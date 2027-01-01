import {
  readingOf,
  type StrokeSegment,
  type StrokeUnit,
} from "@keybr/textinput";
import { toHiragana } from "./kana.ts";

/** Spellings that common Japanese input methods accept, preferred first. */
const table = new Map<string, readonly string[]>();

function add(kana: string, ...spellings: readonly string[]): void {
  table.set(kana, spellings);
}

function row(kana: string, ...consonants: readonly string[]): void {
  for (const [i, char] of [...kana].entries()) {
    if (char !== "　") {
      add(char, ...consonants.map((consonant) => consonant + "aiueo"[i]));
    }
  }
}

row("あいうえお", "");
row("かきくけこ", "k");
row("がぎぐげご", "g");
row("さ　すせそ", "s");
add("し", "shi", "si", "ci");
row("ざ　ずぜぞ", "z");
add("じ", "ji", "zi");
row("た　　てと", "t");
add("ち", "chi", "ti");
add("つ", "tsu", "tu");
row("だぢづでど", "d");
row("なにぬねの", "n");
row("はひ　へほ", "h");
add("ふ", "fu", "hu");
row("ばびぶべぼ", "b");
row("ぱぴぷぺぽ", "p");
row("まみむめも", "m");
row("や　ゆ　よ", "y");
row("らりるれろ", "r");
add("わ", "wa");
add("を", "wo");
add("ゔ", "vu");
row("ぁぃぅぇぉ", "x", "l");
row("ゃ　ゅ　ょ", "xy", "ly");
add("ー", "-");
add("、", ",");
add("。", ".");
add(" ", " ");

/** Spellings of a kana and a small kana typed as one. */
function pairs(
  kana: string,
  small: string,
  ...prefixes: readonly string[]
): void {
  for (const char of small) {
    const vowel = { ゃ: "a", ゅ: "u", ょ: "o", ぁ: "a", ぃ: "i", ぅ: "u" };
    const last =
      (vowel as Record<string, string>)[char] ?? (char === "ぇ" ? "e" : "o");
    add(kana + char, ...prefixes.map((prefix) => prefix + last));
  }
}

const yoon = "ゃゅょ";
pairs("き", yoon, "ky");
pairs("ぎ", yoon, "gy");
pairs("し", yoon, "sh", "sy");
pairs("じ", yoon, "j", "jy", "zy");
pairs("ち", yoon, "ch", "ty", "cy");
pairs("ぢ", yoon, "dy");
pairs("に", yoon, "ny");
pairs("ひ", yoon, "hy");
pairs("び", yoon, "by");
pairs("ぴ", yoon, "py");
pairs("み", yoon, "my");
pairs("り", yoon, "ry");
pairs("し", "ぇ", "sh", "sy");
pairs("じ", "ぇ", "j", "zy", "jy");
pairs("ち", "ぇ", "ch", "ty", "cy");
pairs("ふ", "ぁぃぇぉ", "f");
pairs("て", "ぃ", "th");
pairs("で", "ぃ", "dh");
pairs("で", "ゅ", "dh");
pairs("と", "ぅ", "tw");
pairs("ど", "ぅ", "dw");
pairs("う", "ぃぇ", "w");
add("うぉ", "who");
pairs("ゔ", "ぁぃぇぉ", "v");
pairs("つ", "ぁぃぇぉ", "ts");

const smallTsu = ["xtu", "ltu", "xtsu", "ltsu"];

type Piece = { size: number; spellings: string[] };

/** The kana at the given position, not counting っ and ん before it. */
function syllable(kana: readonly string[], index: number): Piece {
  const char = kana[index];
  const single = table.get(char);
  if (single == null) {
    throw new Error(`Cannot spell ${char}`);
  }
  const pair = table.get(char + kana[index + 1]);
  if (pair == null) {
    return { size: 1, spellings: [...single] };
  }
  // A small kana can also be typed on its own, e.g. "shixya".
  const small = table.get(kana[index + 1])!;
  return {
    size: 2,
    spellings: [...pair, ...single.flatMap((a) => small.map((b) => a + b))],
  };
}

function piece(kana: readonly string[], index: number): Piece {
  const char = kana[index];
  const last = index + 1 >= kana.length;
  if (char === "っ") {
    if (last) {
      return { size: 1, spellings: [...smallTsu] };
    }
    const next = piece(kana, index + 1);
    return {
      size: next.size + 1,
      spellings: [
        // Any consonant but n can be doubled.
        ...next.spellings
          .filter((spelling) => /^[b-df-hj-mp-tv-z]/.test(spelling))
          .map((spelling) => spelling[0] + spelling),
        ...next.spellings.flatMap((spelling) =>
          smallTsu.map((tsu) => tsu + spelling),
        ),
      ],
    };
  }
  if (char === "ん") {
    if (last) {
      return { size: 1, spellings: ["n", "xn"] };
    }
    // How ん is typed depends on what follows, so both are one unit.
    const next = piece(kana, index + 1);
    return {
      size: next.size + 1,
      spellings: [
        ...next.spellings
          .filter((spelling) => !/^[aiueoyn]/.test(spelling))
          .map((spelling) => "n" + spelling),
        ...["nn", "xn", "n'"].flatMap((n) =>
          next.spellings.map((spelling) => n + spelling),
        ),
      ],
    };
  }
  return syllable(kana, index);
}

export function romajiUnits(reading: string): StrokeUnit[] {
  const kana = [...toHiragana(reading)];
  const units: StrokeUnit[] = [];
  for (let i = 0; i < kana.length;) {
    const { size, spellings } = piece(kana, i);
    units.push({ size, spellings: [...new Set(spellings)] });
    i += size;
  }
  return units;
}

/** Every spelling to the kana it types. */
const kanaBySpelling = new Map(
  [...table, ["っ", smallTsu] as const].flatMap(([kana, spellings]) =>
    spellings.map((spelling) => [spelling, kana] as const),
  ),
);

/** Splits romaji into the kana it types and the letters still pending. */
export function composeRomaji(strokes: string): {
  readonly kana: string;
  readonly pending: string;
} {
  let kana = "";
  let i = 0;
  while (i < strokes.length) {
    const size = [4, 3, 2, 1].find((n) =>
      kanaBySpelling.has(strokes.substring(i, i + n)),
    );
    if (size != null) {
      kana += kanaBySpelling.get(strokes.substring(i, i + size));
      i += size;
    } else if (/^(nn|n'|xn)/.test(strokes.substring(i))) {
      kana += "ん";
      i += 2;
    } else if (/^n[^aiueoy]/.test(strokes.substring(i))) {
      kana += "ん";
      i += 1;
    } else if (/^([^aiueo])\1/.test(strokes.substring(i))) {
      kana += "っ";
      i += 1;
    } else {
      break;
    }
  }
  return { kana, pending: strokes.substring(i) };
}

/**
 * Shows a phrase the way it forms while typing romaji. Each kanji appears as
 * soon as its reading is complete: s, せ, せn, 千, 千n, 千な, 千ない.
 */
export function composePhrase(
  strokes: string,
  segments: readonly StrokeSegment[],
): string {
  let { kana, pending } = composeRomaji(strokes);
  const reading = toHiragana(segments.map(readingOf).join(""));
  if (pending === "n" && kana + "ん" === reading) {
    // A single n is enough at the end of a phrase.
    kana = reading;
    pending = "";
  }
  let text = "";
  let start = 0;
  for (const segment of segments) {
    const { length } = readingOf(segment);
    const typed = kana.substring(start, start + length);
    if (typed.length === length) {
      text += segment.text;
    } else {
      // Keeps katakana as it is written.
      text +=
        segment.ruby == null ? segment.text.substring(0, typed.length) : typed;
    }
    start += length;
  }
  return text + pending;
}
