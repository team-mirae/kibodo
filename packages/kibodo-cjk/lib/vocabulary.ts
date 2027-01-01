import { type Keyboard, Language, Layout } from "@keybr/keyboard";
import { type StrokeVocabulary, type StrokeWord } from "@keybr/lesson";
import { Letter } from "@keybr/phonetic-model";
import {
  readingOf,
  type StrokeSegment,
  type StrokeUnit,
} from "@keybr/textinput";
import { type CodePoint, toCodePoints } from "@keybr/unicode";
import { hangulLabel, hangulUnits, isHangulFinal } from "./hangul.ts";
import { kanaUnits } from "./kana.ts";
import { particles, type WordClass } from "./particles.ts";
import { romajiUnits } from "./romaji.ts";

/** Loads the words of a Japanese or Korean layout with their keystrokes. */
export async function loadStrokeVocabulary(
  keyboard: Keyboard,
): Promise<StrokeVocabulary> {
  const toUnits = unitsOf(keyboard);
  const toWord = (
    segments: readonly StrokeSegment[],
    particles: readonly StrokeWord[] = [],
  ): StrokeWord => {
    const units = toUnits(segments.map(readingOf).join(""));
    const strokes = units.map(({ spellings }) => spellings[0]).join("");
    return { segments, strokes: [...toCodePoints(strokes)], particles };
  };
  const words: StrokeWord[] = [];
  switch (keyboard.layout.language) {
    case Language.JA: {
      const { default: data } = await import(
        /* webpackChunkName: "words-ja-kibodo" */ "./data/words-ja.json",
        { with: { type: "json" } }
      );
      for (const [type, list] of Object.entries(data)) {
        const suffixes = particles[type as WordClass].map((text) =>
          toWord([{ text, ruby: null }]),
        );
        for (const word of list) {
          words.push(toWord(parseWord(word), suffixes));
        }
      }
      break;
    }
    case Language.KO: {
      const { default: data } = await import(
        /* webpackChunkName: "words-ko-kibodo" */ "./data/words-ko.json",
        { with: { type: "json" } }
      );
      for (const text of data) {
        words.push(toWord([{ text, ruby: null }]));
      }
      break;
    }
    default:
      throw new Error(`No words for ${keyboard.layout}`);
  }
  return {
    letters: countLetters(words),
    words,
    compose: (segments) => ({
      segments,
      units: toUnits(segments.map(readingOf).join("")),
    }),
  };
}

/** Parses "食|た;べる", where た is the reading of 食. */
export function parseWord(word: string): StrokeSegment[] {
  return word.split(";").map((part) => {
    const [text, ruby = null] = part.split("|");
    return { text, ruby };
  });
}

function unitsOf(keyboard: Keyboard): (reading: string) => StrokeUnit[] {
  const { layout } = keyboard;
  switch (layout) {
    case Layout.JA_KANA:
      return kanaUnits;
    case Layout.JA_ROMAJI:
      return romajiUnits;
    default:
      return (reading) =>
        hangulUnits(
          reading,
          layout,
          (stroke) => keyboard.getCombo(stroke.codePointAt(0)!) != null,
        );
  }
}

function countLetters(words: readonly StrokeWord[]): Letter[] {
  const counts = new Map<CodePoint, number>();
  const count = (strokes: readonly CodePoint[], weight: number) => {
    for (const codePoint of strokes) {
      counts.set(codePoint, (counts.get(codePoint) ?? 0) + weight);
    }
  };
  for (const { strokes, particles } of words) {
    count(strokes, 1);
    for (const particle of particles) {
      count(particle.strokes, 1 / particles.length);
    }
  }
  return Letter.frequencyOrder(
    Letter.normalize(
      [...counts].map(
        ([codePoint, f]) => new Letter(codePoint, f, letterLabel(codePoint)),
      ),
    ),
  );
}

function letterLabel(codePoint: CodePoint): string {
  const label = hangulLabel(codePoint) ?? String.fromCodePoint(codePoint);
  if (isHangulFinal(codePoint)) {
    return `-${label}`;
  }
  // The second ㅗ and ㅜ of 3-set, for compound vowels.
  return codePoint >= 0xe000 && codePoint <= 0xf8ff ? `${label}-` : label;
}
