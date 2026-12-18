import { test } from "node:test";
import { Geometry, keyboardProps, Language, Layout } from "@keybr/keyboard";
import { lessonProps, LessonType, Vocabulary } from "@keybr/lesson";
import { SpeedUnit, uiProps } from "@keybr/result";
import { Settings } from "@keybr/settings";
import { equal } from "rich-assert";
import { keyboardOptions, kibodoProps, normalizeSettings } from "./props.ts";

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
