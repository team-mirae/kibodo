import { test } from "node:test";
import { Layout } from "@keybr/keyboard";
import { TextInput } from "@keybr/textinput";
import { render } from "@testing-library/react";
import { equal } from "rich-assert";
import { ComposeField } from "./ComposeField.tsx";

test("shows the word being typed and wrong keys", () => {
  const unit = (spelling: string) => ({ size: 1, spellings: [spelling] });
  const textInput = new TextInput(
    {
      segments: [{ text: "안녕 나", ruby: null }],
      units: [unit("ㅇㅏㄴ"), unit("ㄴㅕㅇ"), unit(" "), unit("ㄴㅏ")],
    },
    { stopOnError: true, forgiveErrors: true, spaceSkipsWords: false },
  );
  const r = render(
    <ComposeField layout={Layout.KO_2SET} textInput={textInput} />,
  );
  const shown = (key: string) => {
    textInput.appendChar(0, key.codePointAt(0)!, 100);
    r.rerender(<ComposeField layout={Layout.KO_2SET} textInput={textInput} />);
    return r.container.textContent;
  };
  equal(
    [..."ㅇㅏㄴㄴㅕㅇ ㄴ"].map(shown).join("|"),
    "ㅇ|아|안|안ㄴ|안녀|안녕||ㄴ",
  );
  equal(shown("ㅂ"), "ㄴㅂ");
  equal(r.container.querySelector("span span")!.textContent, "ㅂ");
  equal(shown("ㅏ"), "나");
  r.unmount();
});

test("shows kanji once their reading is typed in romaji", () => {
  const unit = (spelling: string, size = 1) => ({
    size,
    spellings: [spelling],
  });
  const textInput = new TextInput(
    {
      segments: [
        { text: "山", ruby: "やま" },
        { text: " ", ruby: null },
        { text: "本", ruby: "ほん" },
        { text: "の", ruby: null },
      ],
      units: [unit("ya"), unit("ma"), unit(" "), unit("ho"), unit("nnno", 2)],
    },
    { stopOnError: true, forgiveErrors: true, spaceSkipsWords: false },
  );
  const view = () => (
    <ComposeField layout={Layout.JA_ROMAJI} textInput={textInput} />
  );
  const r = render(view());
  const shown = [..."yama honnno"].map((key) => {
    textInput.appendChar(0, key.codePointAt(0)!, 100);
    r.rerender(view());
    return r.container.textContent;
  });
  equal(shown.join("|"), "y|や|やm|山||h|ほ|ほn|本|本n|本の");
  r.unmount();
});
