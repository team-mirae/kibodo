import { test } from "node:test";
import { deepEqual, equal, isTrue } from "rich-assert";
import { Attr } from "./chars.ts";
import { type StrokeText } from "./strokes.ts";
import { Feedback, TextInput } from "./textinput.ts";

const settings = {
  stopOnError: true,
  forgiveErrors: true,
  spaceSkipsWords: false,
};

// 新しい
const text: StrokeText = {
  segments: [
    { text: "新", ruby: "あたら" },
    { text: "しい", ruby: null },
  ],
  units: [
    { size: 1, spellings: ["a"] },
    { size: 1, spellings: ["ta"] },
    { size: 1, spellings: ["ra"] },
    { size: 1, spellings: ["shi", "si", "ci"] },
    { size: 1, spellings: ["i"] },
  ],
};

function type(textInput: TextInput, chars: string): Feedback {
  let feedback = Feedback.Succeeded;
  for (const char of chars) {
    feedback = textInput.appendChar(0, char.codePointAt(0)!, 100);
  }
  return feedback;
}

const attrs = (textInput: TextInput) => textInput.units.map((u) => u.attrs);

test("type the preferred spelling", () => {
  const textInput = new TextInput(text, settings);
  equal(textInput.length, 9);
  type(textInput, "atarashii");
  isTrue(textInput.completed);
  deepEqual(attrs(textInput), Array(5).fill(Attr.Hit));
});

test("switch to another spelling", () => {
  const textInput = new TextInput(text, settings);
  equal(type(textInput, "atarasi"), Feedback.Succeeded);
  equal(textInput.length, 8);
  deepEqual(attrs(textInput), [
    Attr.Hit,
    Attr.Hit,
    Attr.Hit,
    Attr.Hit,
    Attr.Cursor,
  ]);
  type(textInput, "i");
  isTrue(textInput.completed);
  textInput.reset();
  equal(textInput.length, 9);
});

test("a typo marks the whole unit, alternatives still work after it", () => {
  const textInput = new TextInput(text, settings);
  equal(type(textInput, "atarasx"), Feedback.Failed);
  equal(attrs(textInput)[3], Attr.Cursor);
  equal(type(textInput, "i"), Feedback.Recovered);
  equal(attrs(textInput)[3], Attr.Miss);
  equal(textInput.steps.filter((step) => step.typo).length, 1);
});
