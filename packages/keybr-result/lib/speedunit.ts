import { Enum, type EnumItem } from "@keybr/lang";
import { defineMessage, type MessageDescriptor } from "react-intl";

/**
 * What was typed, in raw units: the number of characters, the number of
 * actual words, and the elapsed time in milliseconds between the first and the
 * last recorded keystroke.
 */
export type TypedAmount = {
  readonly length: number;
  readonly words: number;
  readonly time: number;
};

export class SpeedUnit implements EnumItem {
  static readonly WPM = new SpeedUnit(
    "wpm",
    "words",
    60000,
    defineMessage({
      id: "t_Words_per_minute",
      defaultMessage: "Words per minute",
    }),
  );
  static readonly WPS = new SpeedUnit(
    "wps",
    "words",
    1000,
    defineMessage({
      id: "t_Words_per_second",
      defaultMessage: "Words per second",
    }),
  );
  static readonly CPM = new SpeedUnit(
    "cpm",
    "characters",
    60000,
    defineMessage({
      id: "t_Characters_per_minute",
      defaultMessage: "Characters per minute",
    }),
  );
  static readonly CPS = new SpeedUnit(
    "cps",
    "characters",
    1000,
    defineMessage({
      id: "t_Characters_per_second",
      defaultMessage: "Characters per second",
    }),
  );
  static readonly ALL = new Enum<SpeedUnit>(
    SpeedUnit.WPM,
    SpeedUnit.WPS,
    SpeedUnit.CPM,
    SpeedUnit.CPS,
  );

  private constructor(
    readonly id: string,
    /** Whether this unit counts characters or actual words. */
    readonly counts: "characters" | "words",
    /** The time period of this unit in milliseconds. */
    readonly period: number,
    readonly name: MessageDescriptor,
  ) {
    Object.freeze(this);
  }

  /**
   * The legacy conversion factor from characters per minute, which treats
   * five characters as one word.
   * @deprecated Only for parsing speed thresholds on the command line.
   * The UI must use the raw `speed` method instead.
   */
  get factor(): number {
    return (this.period / 60000) * (this.counts === "words" ? 1 / 5 : 1);
  }

  /**
   * Computes the raw speed in this unit from what was actually typed.
   * Characters are the recorded keystrokes, words are the actual words typed,
   * there is no "five characters per word" equivalent and no smoothing.
   */
  speed = ({ length, words, time }: TypedAmount): number => {
    if (time > 0) {
      const count = this.counts === "words" ? words : length;
      return count / (time / this.period);
    } else {
      return 0;
    }
  };

  /**
   * Converts a speed in characters per minute to characters in this unit's
   * time period. Only valid for character units; for word units use the
   * `speed` method, which counts actual words.
   */
  measure = (cpm: number): number => {
    if (this.counts === "words") {
      throw new TypeError(
        `Cannot convert characters to words, use SpeedUnit.speed() instead`,
      );
    }
    return (cpm * this.period) / 60000;
  };

  toString() {
    return this.id;
  }

  toJSON() {
    return this.id;
  }
}
