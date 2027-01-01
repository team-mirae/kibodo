import { test } from "node:test";
import { type StrokeText, TextInput } from "@keybr/textinput";
import { render } from "@testing-library/react";
import { equal, includes, isTrue } from "rich-assert";
import { StrokeTextView } from "./StrokeTextView.tsx";

const unit = (...spellings: string[]) => ({ size: 1, spellings });
const text: StrokeText = {
  segments: [
    { text: "本", ruby: "ほん" },
    { text: "が", ruby: null },
    { text: " ", ruby: null },
    { text: "山", ruby: "やま" },
  ],
  units: [
    unit("ほ"),
    unit("ん"),
    unit("か゛"),
    unit(" "),
    unit("や"),
    unit("ま"),
  ],
};

test("furigana fill in above the kanji, phrases stay together", () => {
  const textInput = new TextInput(text, {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: false,
  });
  const view = () => (
    <StrokeTextView
      text={text}
      units={textInput.units}
      lang="ja"
      focused={true}
    />
  );
  const r = render(view());
  const ruby = () => [...r.container.querySelectorAll("ruby")];
  equal(ruby().length, 2);
  equal(ruby()[0].querySelector("rt")!.textContent, "ほん");
  includes(ruby()[0].className, "cursor");
  equal(r.container.firstElementChild!.children.length, 3);

  for (const char of "ほんか") {
    textInput.appendChar(0, char.codePointAt(0)!, 100);
  }
  r.rerender(view());
  includes(ruby()[0].className, "hit");
  const ga = [...r.container.querySelectorAll("span")].find(
    (el) => el.textContent === "が" && el.children.length === 0,
  )!;
  // Half typed, ゛ is missing.
  includes(ga.className, "cursor");
  isTrue(ruby()[1].className.includes("pending"));
  r.unmount();
});

test("the typed word hangs below the current phrase", () => {
  const textInput = new TextInput(text, {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: false,
  });
  const view = () => (
    <StrokeTextView
      text={text}
      units={textInput.units}
      lang="ja"
      focused={true}
      compose={<b>typed</b>}
    />
  );
  const r = render(view());
  const parent = () => r.container.querySelector("b")!.parentElement!;
  const at = (keys: string) => {
    for (const char of keys) {
      textInput.appendChar(0, char.codePointAt(0)!, 100);
    }
    r.rerender(view());
    equal(r.container.querySelectorAll("b").length, 1);
    return parent().querySelector("ruby")!.firstChild!.textContent;
  };
  equal(at(""), "本");
  // Stays until the space is typed.
  equal(at("ほんか゛"), "本");
  equal(at(" "), "山");
  r.unmount();
});
