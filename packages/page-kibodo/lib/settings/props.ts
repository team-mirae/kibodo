import {
  Geometry,
  KeyboardOptions,
  keyboardProps,
  Language,
  Layout,
} from "@keybr/keyboard";
import { themeSettingsKey } from "@keybr/kibodo-ui";
import { lessonProps, LessonType, type Vocabulary } from "@keybr/lesson";
import { SpeedUnit, uiProps } from "@keybr/result";
import { booleanProp, type Settings, stringProp } from "@keybr/settings";

/** Settings that only the kibodo interface uses. */
export const kibodoProps = {
  /** Draw the JIS kana legend in the corner of each key. */
  kana: booleanProp("kibodo.kana", true),
  /** Shade each key by the finger that should press it. */
  fingerZones: booleanProp("kibodo.fingerZones", false),
  /** The color theme: "system", "light" or "dark". */
  theme: stringProp(themeSettingsKey, "system", { maxLength: 16 }),
} as const;

/** The only keyboards kibodo draws, in the order they are listed. */
export const geometries: readonly Geometry[] = [
  Geometry.HHKB_JP,
  Geometry.REALFORCE_RC1_JIS,
  Geometry.MACBOOK_JIS,
];

/** The only speed units kibodo offers. */
export const speedUnits: readonly SpeedUnit[] = [SpeedUnit.CPM, SpeedUnit.WPM];

/**
 * Pins the settings to what kibodo supports: English lessons on the JIS
 * layout, one of the three keyboard models, guided lessons, CPM or WPM.
 */
export function normalizeSettings(settings: Settings): Settings {
  let geometry = settings.get(keyboardProps.geometry);
  if (!geometries.includes(geometry)) {
    geometry = Geometry.HHKB_JP;
  }
  let speedUnit = settings.get(uiProps.speedUnit);
  if (!speedUnits.includes(speedUnit)) {
    speedUnit = SpeedUnit.CPM;
  }
  return settings
    .set(keyboardProps.language, Language.EN)
    .set(keyboardProps.layout, Layout.EN_JP)
    .set(keyboardProps.geometry, geometry)
    .set(lessonProps.type, LessonType.GUIDED)
    .set(uiProps.speedUnit, speedUnit);
}

export function keyboardOptions(settings: Settings): KeyboardOptions {
  return KeyboardOptions.from(normalizeSettings(settings));
}

export function vocabularyOf(settings: Settings): Vocabulary {
  return settings.get(lessonProps.vocabulary);
}

export function geometryName(geometry: Geometry): string {
  switch (geometry) {
    case Geometry.REALFORCE_RC1_JIS:
      return "REALFORCE RC1 JIS";
    case Geometry.MACBOOK_JIS:
      return "MacBook JIS (2026)";
    default:
      return "HHKB Professional JP";
  }
}

export function geometryShortName(geometry: Geometry): string {
  switch (geometry) {
    case Geometry.REALFORCE_RC1_JIS:
      return "RC1 JIS";
    case Geometry.MACBOOK_JIS:
      return "MacBook JIS";
    default:
      return "HHKB JP";
  }
}
