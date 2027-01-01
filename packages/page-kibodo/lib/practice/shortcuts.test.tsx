import { test } from "node:test";
import { Vocabulary } from "@keybr/lesson";
import { act, render } from "@testing-library/react";
import { equal, isFalse, isNull, isTrue } from "rich-assert";
import {
  switchShortcut,
  useSwitchShortcuts,
  vocabularies,
} from "./shortcuts.ts";

const vocabularyShortcut = (event: Parameters<typeof switchShortcut>[0]) =>
  switchShortcut(event, vocabularies);

const key = (code: string, init: Partial<KeyboardEventInit> = {}) => ({
  code,
  key: "",
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  ...init,
});

test("Option/Alt+1 to 4 select the vocabulary by key code", () => {
  equal(vocabularyShortcut(key("Digit1", { altKey: true })), Vocabulary.MODERN);
  equal(
    vocabularyShortcut(key("Digit2", { altKey: true })),
    Vocabulary.CLASSIC,
  );
  equal(vocabularyShortcut(key("Digit3", { altKey: true })), Vocabulary.CODE);
  equal(
    vocabularyShortcut(key("Digit4", { altKey: true })),
    Vocabulary.LITERATURE,
  );
  // macOS reports a composed character as the key.
  equal(
    vocabularyShortcut(key("Digit1", { altKey: true, key: "¡" })),
    Vocabulary.MODERN,
  );
});

test("other chords are not shortcuts", () => {
  isNull(vocabularyShortcut(key("Digit1")));
  isNull(vocabularyShortcut(key("Digit5", { altKey: true })));
  isNull(vocabularyShortcut(key("Digit1", { ctrlKey: true })));
  isNull(vocabularyShortcut(key("Digit1", { metaKey: true })));
  // AltGr reports Ctrl+Alt.
  isNull(vocabularyShortcut(key("Digit1", { altKey: true, ctrlKey: true })));
  isNull(vocabularyShortcut(key("KeyA", { altKey: true })));
});

test("hints show while Option/Alt is held, chords switch and do not leak", () => {
  const switched: Vocabulary[] = [];
  let hints = false;
  function Probe() {
    hints = useSwitchShortcuts(vocabularies, (v) => {
      switched.push(v);
    });
    return null;
  }
  const r = render(<Probe />);
  const leaked: string[] = [];
  const input = document.createElement("textarea");
  document.body.appendChild(input);
  input.addEventListener("keydown", (event) => {
    leaked.push(event.code);
  });

  act(() => {
    input.dispatchEvent(
      new window.KeyboardEvent("keydown", {
        key: "Alt",
        code: "AltLeft",
        altKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  isTrue(hints);

  let event!: KeyboardEvent;
  act(() => {
    event = new window.KeyboardEvent("keydown", {
      key: "™",
      code: "Digit2",
      altKey: true,
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(event);
  });
  isTrue(event.defaultPrevented);
  equal(switched.join(), "classic");
  equal(leaked.length, 0);

  act(() => {
    input.dispatchEvent(
      new window.KeyboardEvent("keyup", {
        key: "Alt",
        code: "AltLeft",
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  isFalse(hints);

  act(() => {
    input.dispatchEvent(
      new window.KeyboardEvent("keydown", {
        key: "Alt",
        code: "AltLeft",
        altKey: true,
        bubbles: true,
      }),
    );
  });
  isTrue(hints);
  act(() => {
    window.dispatchEvent(new window.Event("blur"));
  });
  isFalse(hints);

  input.remove();
  r.unmount();
});

test("hints stay while Option/Alt is held across a switch that remounts", () => {
  let hints = false;
  function Probe() {
    hints = useSwitchShortcuts(vocabularies, () => {});
    return null;
  }
  const down = (code: string, key: string) =>
    new window.KeyboardEvent("keydown", {
      key,
      code,
      altKey: true,
      bubbles: true,
      cancelable: true,
    });
  const first = render(<Probe />);
  act(() => {
    window.dispatchEvent(down("AltLeft", "Alt"));
  });
  isTrue(hints);
  act(() => {
    window.dispatchEvent(down("Digit3", "£"));
  });
  isTrue(hints);
  // The lesson loader unmounts the view and mounts a new one.
  first.unmount();
  hints = false;
  const second = render(<Probe />);
  isTrue(hints);
  act(() => {
    window.dispatchEvent(
      new window.KeyboardEvent("keyup", {
        key: "Alt",
        code: "AltLeft",
        bubbles: true,
      }),
    );
  });
  isFalse(hints);
  second.unmount();
});
