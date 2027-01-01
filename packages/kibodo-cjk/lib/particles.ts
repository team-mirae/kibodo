/** What a Japanese word is, which decides the particles it accepts. */
export type WordClass =
  | "thing"
  | "person"
  | "place"
  | "time"
  | "relative"
  | "suru"
  | "na"
  | "verb"
  | "adjective"
  | "adverb";

export const particles: Readonly<Record<WordClass, readonly string[]>> = {
  thing: ["は", "が", "を", "の", "も"],
  person: ["は", "が", "を", "の", "と", "に", "も"],
  place: ["は", "が", "を", "の", "に", "で", "へ", "から", "まで"],
  /** Points in time, such as 朝. */
  time: ["は", "の", "に", "から", "まで"],
  /** Times relative to now, such as 今日, do not take に. */
  relative: ["は", "の", "も", "から", "まで"],
  /** Nouns which become verbs with する. */
  suru: ["は", "が", "を", "の", "する"],
  /** Adjectives which take な before a noun. */
  na: ["な", "に"],
  verb: [],
  adjective: [],
  adverb: [],
};
