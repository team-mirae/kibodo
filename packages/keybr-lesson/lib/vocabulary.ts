import { Enum, type EnumItem } from "@keybr/lang";

/**
 * Where the lesson text comes from.
 */
export class Vocabulary implements EnumItem {
  /** The modern English word list from permissively licensed sources. */
  static readonly MODERN = new Vocabulary("modern");
  /** The original keybr.com English word list. */
  static readonly CLASSIC = new Vocabulary("classic");
  /** Excerpts of real source code. */
  static readonly CODE = new Vocabulary("code");
  /** Passages of public-domain literature, from the selected corpus. */
  static readonly LITERATURE = new Vocabulary("literature");
  static readonly ALL = new Enum<Vocabulary>(
    Vocabulary.MODERN,
    Vocabulary.CLASSIC,
    Vocabulary.CODE,
    Vocabulary.LITERATURE,
  );

  private constructor(readonly id: string) {
    Object.freeze(this);
  }

  toString() {
    return this.id;
  }

  toJSON() {
    return this.id;
  }
}
