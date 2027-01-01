import { test } from "node:test";
import { Geometry, Layout, loadKeyboard } from "@keybr/keyboard";
import { Letter } from "@keybr/phonetic-model";
import { LCG } from "@keybr/rand";
import { makeKeyStatsMap } from "@keybr/result";
import { Settings } from "@keybr/settings";
import { type CodePoint, toCodePoints } from "@keybr/unicode";
import { equal, isTrue } from "rich-assert";
import {
  StrokeLesson,
  type StrokeVocabulary,
  type StrokeWord,
} from "./strokes.ts";

const word = (text: string, particles: StrokeWord[] = []): StrokeWord => ({
  segments: [{ text, ruby: null }],
  strokes: [...toCodePoints(text)],
  particles,
});

const ga = word("か");
const wo = word("を");

/** Ten common kana make all but one of the words. */
const common = "いうかんしたくとなの";
const words = [...common].flatMap((a, i) =>
  [...common].slice(0, 5).map((b) => word(a + b, i % 2 ? [ga, wo] : [])),
);
const vocabulary: StrokeVocabulary = {
  letters: [..."いうかんしたくとなのをぬむ"].map(
    (char, i) => new Letter(char.codePointAt(0)!, 1 / (i + 1)),
  ),
  words: [...words, word("ぬむ")],
  compose: (segments) => ({
    segments,
    units: segments.flatMap(({ text }) =>
      [...text].map((char) => ({ size: 1, spellings: [char] })),
    ),
  }),
};
const keyboard = loadKeyboard(Layout.JA_KANA, Geometry.HHKB_JP);
const lesson = new StrokeLesson(new Settings(), keyboard, vocabulary);

const textOf = (included: string, focus: string) => {
  const keys = lesson.update(makeKeyStatsMap(lesson.letters, []));
  for (const letter of lesson.letters) {
    keys.exclude(letter);
    if (included.includes(letter.label)) {
      keys.include(letter);
    }
  }
  keys.focus(lesson.letters.find(({ label }) => label === focus)!);
  return lesson
    .generate(keys, LCG(1))
    .segments.map(({ text }) => text)
    .join("");
};

test("starts with enough keys to have real words", () => {
  const keys = lesson.update(makeKeyStatsMap(lesson.letters, []));
  const included = new Set<CodePoint>(
    keys.findIncludedKeys().map(({ letter }) => letter.codePoint),
  );
  const count = words.filter(({ strokes }) =>
    strokes.every((codePoint) => included.has(codePoint)),
  ).length;
  isTrue(count >= 20, String(count));
  isTrue(included.size < lesson.letters.length);
});

test("types only included keys", () => {
  const text = textOf(common, "い");
  isTrue([...text].every((char) => char === " " || common.includes(char)));
  isTrue(text.replaceAll(" ", "").length >= 60);
  isTrue(text.split(" ").every((item) => item !== ""));
});

test("practices a key which only occurs in a particle", () => {
  const text = textOf(common + "を", "を");
  isTrue(
    text.split(" ").every((item) => item.endsWith("を")),
    text,
  );
});

test("practices a key whose words need a key not included yet", () => {
  isTrue(textOf(common + "をぬ", "ぬ").includes("ぬむ"));
});

test("has no made-up words", () => {
  equal(lesson.model.nextWord({} as never), "");
});
