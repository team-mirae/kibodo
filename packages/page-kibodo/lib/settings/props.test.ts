import { test } from "node:test";
import { Geometry, keyboardProps, Language, Layout } from "@keybr/keyboard";
import { lessonProps, LessonType, Vocabulary } from "@keybr/lesson";
import { SpeedUnit, uiProps } from "@keybr/result";
import { Settings } from "@keybr/settings";
import { equal } from "rich-assert";
import {
  keyboardOptions,
  kibodoProps,
  normalizeSettings,
  selectInput,
} from "./props.ts";

test("defaults", () => {
  const settings = normalizeSettings(new Settings());
  equal(settings.get(keyboardProps.geometry), Geometry.HHKB_JP);
  equal(settings.get(keyboardProps.layout), Layout.EN_JP);
  equal(settings.get(keyboardProps.language), Language.EN);
  equal(settings.get(keyboardProps.noRightShift), true);
  equal(settings.get(uiProps.speedUnit), SpeedUnit.CPM);
  equal(settings.get(lessonProps.vocabulary), Vocabulary.MODERN);
  equal(settings.get(lessonProps.targetSpeed), 175);
  equal(settings.get(lessonProps.type), LessonType.GUIDED);
  equal(settings.get(kibodoProps.kana), true);
  equal(settings.get(kibodoProps.fingerZones), false);
});

test("pin unsupported values", () => {
  const settings = normalizeSettings(
    new Settings()
      .set(keyboardProps.language, Language.DE)
      .set(keyboardProps.layout, Layout.DE_DE)
      .set(keyboardProps.geometry, Geometry.ISO_102)
      .set(uiProps.speedUnit, SpeedUnit.WPS)
      .set(lessonProps.type, LessonType.BOOKS),
  );
  equal(settings.get(keyboardProps.geometry), Geometry.HHKB_JP);
  equal(settings.get(keyboardProps.layout), Layout.EN_JP);
  equal(settings.get(uiProps.speedUnit), SpeedUnit.CPM);
  equal(settings.get(lessonProps.type), LessonType.GUIDED);
});

test("keep supported values", () => {
  const options = keyboardOptions(
    new Settings()
      .set(keyboardProps.geometry, Geometry.REALFORCE_RC1_JIS)
      .set(uiProps.speedUnit, SpeedUnit.WPM),
  );
  equal(options.geometry, Geometry.REALFORCE_RC1_JIS);
  equal(options.layout, Layout.EN_JP);
});

test("keep the MacBook JIS geometry", () => {
  const options = keyboardOptions(
    new Settings().set(keyboardProps.geometry, Geometry.MACBOOK_JIS),
  );
  equal(options.geometry, Geometry.MACBOOK_JIS);
  equal(options.layout, Layout.EN_JP);
});

test("each language remembers its input method", () => {
  const layout = (settings: Settings, language: Language) => {
    const options = keyboardOptions(
      settings.set(keyboardProps.language, language),
    );
    equal(options.geometry, Geometry.HHKB_JP);
    return options.layout;
  };
  let settings = new Settings();
  equal(layout(settings, Language.JA), Layout.JA_KANA);
  equal(layout(settings, Language.KO), Layout.KO_2SET);
  settings = selectInput(settings, Layout.JA_ROMAJI);
  settings = selectInput(settings, Layout.KO_3SET_390);
  // Survives being saved and loaded.
  settings = new Settings(settings.toJSON());
  equal(layout(settings, Language.JA), Layout.JA_ROMAJI);
  equal(layout(settings, Language.EN), Layout.EN_JP);
  equal(layout(settings, Language.KO), Layout.KO_3SET_390);
});
