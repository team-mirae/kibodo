import { test } from "node:test";
import { Geometry, Layout, loadKeyboard } from "@keybr/keyboard";
import { type StrokeVocabulary } from "@keybr/lesson";
import { readingOf } from "@keybr/textinput";
import { equal, fail, isTrue } from "rich-assert";
import { toHiragana } from "./kana.ts";
import { loadStrokeVocabulary } from "./vocabulary.ts";

const text = (word: StrokeVocabulary["words"][number]) =>
  word.segments.map(readingOf).join("");
const typed = (word: StrokeVocabulary["words"][number]) =>
  String.fromCodePoint(...word.strokes);

/** What a kana keyboard composes from ゛ and ゜. */
function kanaInput(strokes: string): string {
  return strokes
    .replaceAll("\u309b", "\u3099")
    .replaceAll("\u309c", "\u309a")
    .normalize("NFC");
}

/** A minimal romaji input method, independent of the spelling tables. */
function romajiInput(strokes: string): string {
  const rows: Record<string, string> = {
    "": "あいうえお", k: "かきくけこ", g: "がぎぐげご", s: "さしすせそ",
    z: "ざじずぜぞ", t: "たちつてと", d: "だぢづでど", n: "なにぬねの",
    h: "はひふへほ", b: "ばびぶべぼ", p: "ぱぴぷぺぽ", m: "まみむめも",
    r: "らりるれろ", x: "ぁぃぅぇぉ",
  }; // prettier-ignore
  const map = new Map<string, string>();
  for (const [consonant, kana] of Object.entries(rows)) {
    [...kana].forEach((char, i) => map.set(consonant + "aiueo"[i], char));
    if (consonant !== "" && consonant !== "x") {
      ["ゃ", "ゅ", "ょ"].forEach((small, i) =>
        map.set(`${consonant}y${"auo"[i]}`, kana[1] + small),
      );
    }
  }
  const extra =
    "ya や yu ゆ yo よ wa わ wo を shi し chi ち tsu つ fu ふ ji じ vu ゔ - ー " +
    "sha しゃ shu しゅ sho しょ she しぇ ja じゃ ju じゅ jo じょ je じぇ " +
    "cha ちゃ chu ちゅ cho ちょ che ちぇ fa ふぁ fi ふぃ fe ふぇ fo ふぉ " +
    "thi てぃ dhi でぃ dhu でゅ twu とぅ dwu どぅ wi うぃ we うぇ who うぉ " +
    "va ゔぁ vi ゔぃ ve ゔぇ vo ゔぉ tsa つぁ tsi つぃ tse つぇ tso つぉ " +
    "xtu っ xya ゃ xyu ゅ xyo ょ";
  const list = extra.split(" ");
  for (let i = 0; i < list.length; i += 2) {
    map.set(list[i], list[i + 1]);
  }
  let out = "";
  for (let i = 0; i < strokes.length;) {
    const size = [4, 3, 2, 1].find((n) => map.has(strokes.slice(i, i + n)));
    if (size != null) {
      out += map.get(strokes.slice(i, i + size));
      i += size;
    } else if (strokes.startsWith("nn", i)) {
      out += "ん";
      i += 2;
    } else if (strokes[i] === "n") {
      out += "ん";
      i += 1;
    } else if (strokes[i] === strokes[i + 1]) {
      out += "っ";
      i += 1;
    } else {
      fail(`Cannot parse ${strokes} at ${i}`);
    }
  }
  return out;
}

/** What a 3-set input method composes from conjoining letters. */
function threeSetInput(strokes: string): string {
  const pairs: [string, string][] = [
    // Initials, vowels and finals, as in libhangul.
    ["\u1100\u1100", "\u1101"], ["\u1103\u1103", "\u1104"],
    ["\u1107\u1107", "\u1108"], ["\u1109\u1109", "\u110a"],
    ["\u110c\u110c", "\u110d"],
    ["\u1169\u1161", "\u116a"], ["\u1169\u1162", "\u116b"],
    ["\u1169\u1175", "\u116c"], ["\u116e\u1165", "\u116f"],
    ["\u116e\u1166", "\u1170"], ["\u116e\u1175", "\u1171"],
    ["\u1173\u1175", "\u1174"],
    ["\u11a8\u11a8", "\u11a9"], ["\u11a8\u11ba", "\u11aa"],
    ["\u11ab\u11bd", "\u11ac"], ["\u11ab\u11c2", "\u11ad"],
    ["\u11af\u11a8", "\u11b0"], ["\u11af\u11b7", "\u11b1"],
    ["\u11af\u11b8", "\u11b2"], ["\u11af\u11ba", "\u11b3"],
    ["\u11af\u11c0", "\u11b4"], ["\u11af\u11c1", "\u11b5"],
    ["\u11af\u11c2", "\u11b6"], ["\u11b8\u11ba", "\u11b9"],
  ]; // prettier-ignore
  strokes = strokes
    .replaceAll("\ue169", "\u1169")
    .replaceAll("\ue16e", "\u116e");
  for (const [pair, letter] of pairs) {
    strokes = strokes.replaceAll(pair, letter);
  }
  return strokes.normalize("NFC");
}

const inputs: [Layout, number, (strokes: string) => string][] = [
  [Layout.JA_KANA, 3500, kanaInput],
  [Layout.JA_ROMAJI, 3500, romajiInput],
  [Layout.KO_3SET_390, 3000, threeSetInput],
  [Layout.KO_3SET_FINAL, 3000, threeSetInput],
  [Layout.KO_3SET_NOSHIFT, 3000, threeSetInput],
];

for (const [layout, count, input] of inputs) {
  test(`every word can be typed with ${layout}`, async () => {
    const keyboard = loadKeyboard(layout, Geometry.HHKB_JP);
    const { words, letters } = await loadStrokeVocabulary(keyboard);
    isTrue(words.length >= count);
    for (const word of words) {
      for (const item of [word, ...word.particles]) {
        equal(input(typed(item)), toHiragana(text(item)));
      }
    }
    for (const { codePoint } of letters) {
      const combo = keyboard.getCombo(codePoint);
      isTrue(combo != null && !combo.alt, String.fromCodePoint(codePoint));
      isTrue(keyboard.getShape(combo!.id) != null);
    }
  });
}

test("every word can be typed with 2-set", async () => {
  const keyboard = loadKeyboard(Layout.KO_2SET, Geometry.HHKB_JP);
  const threeSet = await loadStrokeVocabulary(
    loadKeyboard(Layout.KO_3SET_NOSHIFT, Geometry.HHKB_JP),
  );
  const { words, letters } = await loadStrokeVocabulary(keyboard);
  for (const { codePoint } of letters) {
    isTrue(keyboard.getCombo(codePoint) != null);
  }
  const find = (value: string) =>
    typed(words[threeSet.words.findIndex((word) => text(word) === value)]);
  equal(find("없다"), "ㅇㅓㅂㅅㄷㅏ");
  equal(find("있다"), "ㅇㅣㅆㄷㅏ");
  equal(find("사회"), "ㅅㅏㅎㅗㅣ");
});

test("3-set unshifted never needs Shift", async () => {
  const keyboard = loadKeyboard(Layout.KO_3SET_NOSHIFT, Geometry.HHKB_JP);
  const { letters } = await loadStrokeVocabulary(keyboard);
  for (const { codePoint } of letters) {
    equal(keyboard.getCombo(codePoint)!.shift, false);
  }
});
