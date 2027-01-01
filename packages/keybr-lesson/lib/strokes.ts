import { type Keyboard, Ngram1, Ngram2 } from "@keybr/keyboard";
import { type Letter, PhoneticModel } from "@keybr/phonetic-model";
import { randomSample, type RNGStream } from "@keybr/rand";
import { type KeyStatsMap } from "@keybr/result";
import { type Settings } from "@keybr/settings";
import { type StrokeSegment, type StrokeText } from "@keybr/textinput";
import { type CodePoint, type CodePointSet } from "@keybr/unicode";
import { type LessonKeys } from "./key.ts";
import { Lesson } from "./lesson.ts";
import { selectLessonKeys } from "./select.ts";
import { lessonProps } from "./settings.ts";

/** A word or a particle, and the keystrokes it takes. */
export type StrokeWord = {
  readonly segments: readonly StrokeSegment[];
  readonly strokes: readonly CodePoint[];
  /** The particles which can follow this word. */
  readonly particles: readonly StrokeWord[];
};

/** Everything a lesson needs to know about a language and its input method. */
export type StrokeVocabulary = {
  /** Every keystroke the words use, by frequency. */
  readonly letters: readonly Letter[];
  readonly words: readonly StrokeWord[];
  /** Works out the keystrokes of a text. */
  readonly compose: (segments: readonly StrokeSegment[]) => StrokeText;
};

type Phrase = {
  readonly word: StrokeWord;
  readonly particle: StrokeWord | null;
};

/** The least number of words to start with. */
const minWords = 20;
/** With fewer phrases than this, the slowest key is mixed with other words. */
const minPhrases = 10;
/** How often a word is followed by a particle, if it can be. */
const particleRate = 0.8;
/** Do not repeat a word within this many words. */
const recentWords = 3;

const space: StrokeSegment = { text: " ", ruby: null };

/**
 * A guided lesson for languages where keystrokes compose characters. It
 * always uses real words, followed by a particle that suits them.
 */
export class StrokeLesson extends Lesson {
  readonly vocabulary: StrokeVocabulary;
  readonly #minSize: number;

  constructor(
    settings: Settings,
    keyboard: Keyboard,
    vocabulary: StrokeVocabulary,
  ) {
    super(settings, keyboard, new LettersOnly(keyboard, vocabulary.letters));
    this.vocabulary = vocabulary;
    this.#minSize = findMinSize(vocabulary);
  }

  override get letters(): readonly Letter[] {
    return this.vocabulary.letters;
  }

  override update(keyStatsMap: KeyStatsMap): LessonKeys {
    return selectLessonKeys(
      this.settings,
      this.letters,
      keyStatsMap,
      this.#minSize,
    );
  }

  override generate(lessonKeys: LessonKeys, rng: RNGStream): StrokeText {
    const included = new Set(
      lessonKeys.findIncludedKeys().map(({ letter }) => letter.codePoint),
    );
    const focus = lessonKeys.findFocusedKey()?.letter.codePoint ?? null;
    const words = this.vocabulary.words.filter((word) => fits(word, included));
    const focused = focus != null ? this.#focused(focus, included) : [];
    const length =
      100 + Math.round(this.settings.get(lessonProps.length) * 100);
    const segments: StrokeSegment[] = [];
    const recent: StrokeWord[] = [];
    let strokes = 0;
    while (strokes < length) {
      let phrase!: Phrase;
      for (let attempt = 0; attempt < 10; attempt++) {
        const useFocused =
          focused.length > 0 &&
          (words.length === 0 || focused.length >= minPhrases || rng() < 0.5);
        phrase = useFocused
          ? randomSample(focused, rng)
          : randomPhrase(randomSample(words, rng), included, rng);
        if (!recent.includes(phrase.word)) {
          break;
        }
      }
      const { word, particle } = phrase;
      recent.push(word);
      if (recent.length > recentWords) {
        recent.shift();
      }
      if (segments.length > 0) {
        segments.push(space);
        strokes += 1;
      }
      segments.push(...word.segments, ...(particle?.segments ?? []));
      strokes += word.strokes.length + (particle?.strokes.length ?? 0);
    }
    return this.vocabulary.compose(segments);
  }

  /** Phrases to practice the given key with. */
  #focused(focus: CodePoint, included: CodePointSet): Phrase[] {
    const phrases: Phrase[] = [];
    for (const word of this.vocabulary.words) {
      const inWord = word.strokes.includes(focus);
      if (inWord) {
        phrases.push({ word, particle: null });
      }
      for (const particle of word.particles) {
        if (inWord || particle.strokes.includes(focus)) {
          phrases.push({ word, particle });
        }
      }
    }
    const fitting = phrases.filter(
      ({ word, particle }) =>
        fits(word, included) && (particle == null || fits(particle, included)),
    );
    if (fitting.length > 0) {
      return fitting;
    }
    // A rare key may only occur together with keys not included yet. Without
    // these words it could never be learned. Use as few new keys as possible.
    const missing = ({ word, particle }: Phrase): number =>
      new Set(
        [...word.strokes, ...(particle?.strokes ?? [])].filter(
          (codePoint) => !included.has(codePoint),
        ),
      ).size;
    return phrases
      .map((phrase) => ({ phrase, count: missing(phrase) }))
      .sort((a, b) => a.count - b.count)
      .slice(0, minPhrases)
      .map(({ phrase }) => phrase);
  }
}

function fits({ strokes }: StrokeWord, included: CodePointSet): boolean {
  return strokes.every((codePoint) => included.has(codePoint));
}

function randomPhrase(
  word: StrokeWord,
  included: CodePointSet,
  rng: RNGStream,
): Phrase {
  const particles = word.particles.filter((item) => fits(item, included));
  return {
    word,
    particle:
      particles.length > 0 && rng() < particleRate
        ? randomSample(particles, rng)
        : null,
  };
}

/** The number of letters which make up enough real words to start with. */
function findMinSize({ letters, words }: StrokeVocabulary): number {
  for (let size = 6; size < letters.length; size++) {
    const included = new Set(
      letters.slice(0, size).map(({ codePoint }) => codePoint),
    );
    if (words.filter((word) => fits(word, included)).length >= minWords) {
      return size;
    }
  }
  return letters.length;
}

/** There is no phonetic model, because there are no made-up words. */
class LettersOnly extends PhoneticModel {
  constructor({ layout }: Keyboard, letters: readonly Letter[]) {
    super(layout.language, letters);
  }

  override nextWord(): string {
    return "";
  }

  override ngram1(): Ngram1 {
    return new Ngram1(this.letters.map(({ codePoint }) => codePoint));
  }

  override ngram2(): Ngram2 {
    return new Ngram2(this.letters.map(({ codePoint }) => codePoint));
  }
}
