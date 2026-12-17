import { test } from "node:test";
import { Settings } from "@keybr/settings";
import { equal } from "rich-assert";
import { LessonType } from "./lessontype.ts";
import { lessonProps } from "./settings.ts";
import { Vocabulary } from "./vocabulary.ts";

test("default lesson settings", () => {
  const settings = new Settings();
  equal(settings.get(lessonProps.type), LessonType.GUIDED);
  equal(settings.get(lessonProps.vocabulary), Vocabulary.MODERN);
});

test("vocabulary setting", () => {
  for (const vocabulary of Vocabulary.ALL) {
    const settings = new Settings().set(lessonProps.vocabulary, vocabulary);
    equal(settings.get(lessonProps.vocabulary), vocabulary);
    equal(
      new Settings(JSON.parse(JSON.stringify(settings.toJSON()))).get(
        lessonProps.vocabulary,
      ),
      vocabulary,
    );
  }
  equal(Vocabulary.ALL.get("code"), Vocabulary.CODE);
  equal(
    new Settings({ "lesson.vocabulary": "bogus" }).get(lessonProps.vocabulary),
    Vocabulary.MODERN,
  );
});
