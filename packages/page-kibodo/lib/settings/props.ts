import {
  Emulation,
  Geometry,
  KeyboardOptions,
  keyboardProps,
  Language,
  Layout,
} from "@keybr/keyboard";
import { themeSettingsKey } from "@keybr/kibodo-ui";
import { Enum } from "@keybr/lang";
import { lessonProps, LessonType, type Vocabulary } from "@keybr/lesson";
import { SpeedUnit, uiProps } from "@keybr/result";
import {
  booleanProp,
  itemProp,
  type Settings,
  stringProp,
} from "@keybr/settings";

/** What to practice, in the order of the switch in the top bar. */
export const languages: readonly {
  readonly language: Language;
  readonly label: string;
  readonly name: string;
}[] = [
  { language: Language.EN, label: "ABC", name: "English" },
  { language: Language.KO, label: "가", name: "Korean" },
  { language: Language.JA, label: "かな", name: "Japanese" },
];

/** How to type Japanese, the default first. */
export const japaneseInputs: readonly Layout[] = [
  Layout.JA_KANA,
  Layout.JA_ROMAJI,
];

/** How to type Korean, the default first. */
export const koreanInputs: readonly Layout[] = [
  Layout.KO_2SET,
  Layout.KO_3SET_390,
  Layout.KO_3SET_FINAL,
  Layout.KO_3SET_NOSHIFT,
];

/** Settings that only the kibodo interface uses. */
export const kibodoProps = {
  /** Draw the JIS kana legend in the corner of each key. */
  kana: booleanProp("kibodo.kana", true),
  /** The input method to practice Japanese with. */
  japaneseInput: itemProp(
    "kibodo.japaneseInput",
    new Enum(...japaneseInputs),
    Layout.JA_KANA,
  ),
  /** The input method to practice Korean with. */
  koreanInput: itemProp(
    "kibodo.koreanInput",
    new Enum(...koreanInputs),
    Layout.KO_2SET,
  ),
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
 * Pins the settings to what kibodo supports: English, Korean or Japanese
 * lessons on a JIS keyboard, each with its own layout, one of the three keyboard models, guided lessons, CPM or WPM.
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
  let language = settings.get(keyboardProps.language);
  if (!languages.some((item) => item.language === language)) {
    language = Language.EN;
  }
  return settings
    .set(keyboardProps.language, language)
    .set(keyboardProps.layout, layoutOf(settings, language))
    .set(keyboardProps.emulation, Emulation.Forward)
    .set(keyboardProps.geometry, geometry)
    .set(lessonProps.type, LessonType.GUIDED)
    .set(uiProps.speedUnit, speedUnit);
}

/** Each language remembers its own input method. */
function layoutOf(settings: Settings, language: Language): Layout {
  switch (language) {
    case Language.JA:
      return settings.get(kibodoProps.japaneseInput);
    case Language.KO:
      return settings.get(kibodoProps.koreanInput);
    default:
      return Layout.EN_JP;
  }
}

/** The input methods of a language, none for English. */
export function inputsOf(language: Language): readonly Layout[] {
  switch (language) {
    case Language.JA:
      return japaneseInputs;
    case Language.KO:
      return koreanInputs;
    default:
      return [];
  }
}

/** Selects an input method for the language it belongs to. */
export function selectInput(settings: Settings, layout: Layout): Settings {
  return layout.language === Language.JA
    ? settings.set(kibodoProps.japaneseInput, layout)
    : settings.set(kibodoProps.koreanInput, layout);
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
