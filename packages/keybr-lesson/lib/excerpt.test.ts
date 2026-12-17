import { test } from "node:test";
import { Layout, loadKeyboard } from "@keybr/keyboard";
import { FakePhoneticModel } from "@keybr/phonetic-model";
import { LCG } from "@keybr/rand";
import { makeKeyStatsMap, TextType } from "@keybr/result";
import { Settings } from "@keybr/settings";
import { equal, isTrue, notEqual } from "rich-assert";
import { ExcerptLesson } from "./excerpt.ts";

test("generate excerpts", () => {
  const excerpts = [
    { text: "fn main() { run(); }", source: "a.rs:1-3" },
    { text: "let x = 1;", source: "b.rs:5-5" },
    { text: "   ", source: "empty.rs:1-1" },
  ];
  const lesson = new ExcerptLesson(
    new Settings(),
    loadKeyboard(Layout.EN_JP),
    new FakePhoneticModel(),
    excerpts,
  );
  equal(lesson.textType, TextType.CODE);
  equal(lesson.excerpts.length, 2);
  const lessonKeys = lesson.update(makeKeyStatsMap(lesson.letters, []));
  const rng = LCG(1);
  let previous = null;
  for (let i = 0; i < 10; i++) {
    const text = lesson.generate(lessonKeys, rng);
    isTrue(lesson.current != null);
    equal(text, lesson.current!.text);
    notEqual(lesson.current, previous);
    previous = lesson.current;
  }
});

test("no excerpts", () => {
  const lesson = new ExcerptLesson(
    new Settings(),
    loadKeyboard(Layout.EN_JP),
    new FakePhoneticModel(),
    [],
  );
  const lessonKeys = lesson.update(makeKeyStatsMap(lesson.letters, []));
  equal(lesson.generate(lessonKeys, LCG(1)), "");
  equal(lesson.current, null);
});
