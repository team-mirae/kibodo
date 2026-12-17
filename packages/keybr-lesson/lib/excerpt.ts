import { type Keyboard } from "@keybr/keyboard";
import { Letter, type PhoneticModel } from "@keybr/phonetic-model";
import { type RNGStream } from "@keybr/rand";
import { type KeyStatsMap, TextType } from "@keybr/result";
import { type Settings } from "@keybr/settings";
import { LessonKeys } from "./key.ts";
import { Lesson } from "./lesson.ts";
import { Target } from "./target.ts";

/**
 * A piece of text to type as a whole, such as an excerpt of real source code
 * or a passage of literature.
 */
export type Excerpt = {
  /** The text to type, a single line. */
  readonly text: string;
  /** Where the text comes from, shown as a caption. */
  readonly source: string;
};

/**
 * A lesson that types whole excerpts picked at random, as one flowing line.
 */
export class ExcerptLesson extends Lesson {
  readonly textType: TextType;
  readonly excerpts: readonly Excerpt[];
  /** The most recently generated excerpt. */
  current: Excerpt | null = null;

  constructor(
    settings: Settings,
    keyboard: Keyboard,
    model: PhoneticModel,
    excerpts: readonly Excerpt[],
    textType: TextType = TextType.CODE,
  ) {
    super(settings, keyboard, model);
    this.textType = textType;
    this.excerpts = excerpts.filter(({ text }) => text.trim().length > 0);
  }

  override get letters(): readonly Letter[] {
    return Letter.programming;
  }

  override update(keyStatsMap: KeyStatsMap) {
    return LessonKeys.includeAll(keyStatsMap, new Target(this.settings));
  }

  override generate(lessonKeys: LessonKeys, rng: RNGStream) {
    const { excerpts } = this;
    if (excerpts.length === 0) {
      this.current = null;
      return "";
    }
    let excerpt = excerpts[Math.floor(rng() * excerpts.length)];
    if (excerpts.length > 1) {
      // Do not repeat the same excerpt twice in a row.
      while (excerpt === this.current) {
        excerpt = excerpts[Math.floor(rng() * excerpts.length)];
      }
    }
    this.current = excerpt;
    return excerpt.text;
  }
}
