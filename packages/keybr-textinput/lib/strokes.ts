/**
 * Text which is typed as keystrokes that compose characters, such as kana,
 * romaji or hangul. What is drawn differs from what is typed.
 */
export type StrokeText = {
  /** What is drawn. */
  readonly segments: readonly StrokeSegment[];
  /** What is typed. The sizes add up to the length of all readings. */
  readonly units: readonly StrokeUnit[];
};

/** A run of text with an optional reading drawn above it. */
export type StrokeSegment = {
  readonly text: string;
  /** The reading, or null if the text is its own reading. */
  readonly ruby: string | null;
};

/** The shortest piece of a reading which can be typed on its own. */
export type StrokeUnit = {
  /** The number of characters of the reading this unit covers. */
  readonly size: number;
  /** Keystroke sequences which type this unit, the preferred one first. */
  readonly spellings: readonly string[];
};

export function isStrokeText(v: unknown): v is StrokeText {
  return v != null && typeof v === "object" && "units" in v;
}

/** The reading of a segment, one character per typed step. */
export function readingOf({ text, ruby }: StrokeSegment): string {
  return ruby ?? text;
}
