import { type StrokeUnit } from "@keybr/textinput";

const dakuten = "\u309b";
const handakuten = "\u309c";

/** Katakana to hiragana; everything else, including ー, stays as it is. */
export function toHiragana(text: string): string {
  return text.replaceAll(/[ァ-ヶ]/g, (c) =>
    String.fromCodePoint(c.codePointAt(0)! - 0x60),
  );
}

/** The keys which type a kana on a JIS keyboard, e.g. か and ゛ for が. */
export function kanaStrokes(char: string): string {
  return toHiragana(char)
    .normalize("NFD")
    .replaceAll("\u3099", dakuten)
    .replaceAll("\u309a", handakuten);
}

export function kanaUnits(reading: string): StrokeUnit[] {
  return [...reading].map((char) => ({
    size: 1,
    spellings: [kanaStrokes(char)],
  }));
}
