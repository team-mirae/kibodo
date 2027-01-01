import { Vocabulary } from "@keybr/lesson";
import { useEffect, useSyncExternalStore } from "react";

/** The vocabularies in switch order, Option/Alt+1 to 4. */
export const vocabularies: readonly Vocabulary[] = [
  Vocabulary.MODERN,
  Vocabulary.CLASSIC,
  Vocabulary.CODE,
  Vocabulary.LITERATURE,
];

type KeyInit = {
  readonly code: string;
  readonly key: string;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
};

/**
 * Maps Option/Alt+1 to 4 to an option of the switch below the keys strip: a
 * vocabulary in English, an input method in Korean and Japanese. Matches on the physical key
 * code, because Option+digit composes a character such as "¡" on macOS.
 * Ctrl and Cmd are not used, and AltGr (Ctrl+Alt) is left alone.
 */
export function switchShortcut<T>(
  event: KeyInit,
  options: readonly T[],
): T | null {
  if (!event.altKey || event.ctrlKey || event.metaKey) {
    return null;
  }
  const match = /^Digit([1-9])$/.exec(event.code);
  if (match == null) {
    return null;
  }
  return options[Number(match[1]) - 1] ?? null;
}

/** A bare Option/Alt key press, which shows the shortcut hints. */
export function isAltKey(event: Pick<KeyInit, "key" | "code">): boolean {
  return (
    event.key === "Alt" || event.code === "AltLeft" || event.code === "AltRight"
  );
}

/**
 * Whether Option/Alt is held, kept outside React so that it survives the
 * practice view being remounted, which happens on every vocabulary switch
 * while the new lesson loads. The listeners are installed once, on the first
 * subscriber, and stay for the life of the page.
 */
const altStore = (() => {
  let held = false;
  let installed = false;
  const listeners = new Set<() => void>();
  const set = (value: boolean) => {
    if (held !== value) {
      held = value;
      for (const listener of listeners) {
        listener();
      }
    }
  };
  const install = () => {
    installed = true;
    const sync = (event: KeyboardEvent) => {
      if (isAltKey(event)) {
        set(event.type === "keydown");
      } else {
        // Catches a release that happened while the window had no focus.
        set(event.altKey && !event.ctrlKey && !event.metaKey);
      }
    };
    window.addEventListener("keydown", sync, true);
    window.addEventListener("keyup", sync, true);
    window.addEventListener("blur", () => {
      set(false);
    });
  };
  return {
    subscribe(listener: () => void): () => void {
      if (!installed) {
        install();
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get(): boolean {
      return held;
    },
  };
})();

/**
 * Selects one of the options with Option/Alt+1 to 4, and reports whether the
 * hints should be shown, which is for as long as Option/Alt is held, also
 * after a switch. The events are captured on the window before the lesson's
 * text input can see them, so neither the bare modifier nor the chords are
 * typed into the lesson.
 */
export function useSwitchShortcuts<T>(
  options: readonly T[],
  onSwitch: (option: T) => void,
): boolean {
  const showHints = useSyncExternalStore(
    altStore.subscribe,
    altStore.get,
    () => false,
  );
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isAltKey(event)) {
        // Do not let Windows browsers move the focus to the menu bar.
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const option = switchShortcut(event, options);
      if (option != null) {
        event.preventDefault();
        event.stopPropagation();
        onSwitch(option);
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (isAltKey(event) || switchShortcut(event, options) != null) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const handleBeforeInput = (event: InputEvent) => {
      // Option+digit compositions on macOS, should the keydown get through.
      if (altStore.get()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("beforeinput", handleBeforeInput, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("beforeinput", handleBeforeInput, true);
    };
  }, [options, onSwitch]);
  return showHints;
}
