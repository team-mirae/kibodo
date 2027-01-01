import { test } from "node:test";
import { Geometry, Layout, loadKeyboard } from "@keybr/keyboard";
import { readingOf } from "@keybr/textinput";
import { deepEqual, equal, isTrue } from "rich-assert";
import { composeHangul, hangulUnits } from "./hangul.ts";
import { toHiragana } from "./kana.ts";
import { composePhrase, composeRomaji } from "./romaji.ts";
import { loadStrokeVocabulary, parseWord } from "./vocabulary.ts";

/** What is shown after each keystroke. */
function steps(layout: Layout, text: string): string[] {
  const keyboard = loadKeyboard(layout, Geometry.HHKB_JP);
  const strokes = hangulUnits(
    text,
    layout,
    (stroke) => keyboard.getCombo(stroke.codePointAt(0)!) != null,
  )
    .map(({ spellings }) => spellings[0])
    .join("");
  return [...strokes].map((_, i) => composeHangul(strokes.slice(0, i + 1)));
}

test("2-set", () => {
  const show = (text: string) => steps(Layout.KO_2SET, text).join(" ");
  equal(show("안녕"), "ㅇ 아 안 안ㄴ 안녀 안녕");
  equal(show("가다"), "ㄱ 가 갇 가다");
  equal(show("없이"), "ㅇ 어 업 없 없ㅇ 없이");
  equal(show("갑시"), "ㄱ 가 갑 값 갑시");
  equal(show("과일"), "ㄱ 고 과 광 과이 과일");
  equal(show("있어"), "ㅇ 이 있 있ㅇ 있어");
  equal(show("아빠"), "ㅇ 아 아ㅃ 아빠");
});

test("3-set", () => {
  const show = (text: string) => steps(Layout.KO_3SET_390, text).join(" ");
  // Finals have keys of their own, so consonants never move.
  equal(show("안녕"), "ㅇ 아 안 안ㄴ 안녀 안녕");
  equal(show("가다"), "ㄱ 가 가ㄷ 가다");
  equal(show("까"), "ㄱ ㄲ 까");
  equal(show("과"), "ㄱ 고 과");
});

test("stray letters stay as they are", () => {
  deepEqual(["ㅏㅗ", "ㄱㄱ", "ㅗㅏ", "\u11ab\u11ab", ""].map(composeHangul), [
    "ㅏㅗ",
    "ㄱㄱ",
    "ㅘ",
    "ㄴㄴ",
    "",
  ]);
});

for (const layout of [
  Layout.KO_2SET,
  Layout.KO_3SET_390,
  Layout.KO_3SET_FINAL,
  Layout.KO_3SET_NOSHIFT,
]) {
  test(`composes every word typed with ${layout}`, async () => {
    const { words } = await loadStrokeVocabulary(
      loadKeyboard(layout, Geometry.HHKB_JP),
    );
    for (const { segments, strokes } of words) {
      equal(composeHangul(String.fromCodePoint(...strokes)), segments[0].text);
    }
  });
}

test("romaji", () => {
  const show = (strokes: string, word: string) =>
    [...strokes]
      .map((_, i) => composePhrase(strokes.slice(0, i + 1), parseWord(word)))
      .join(" ");
  equal(show("sennnai", "千|せん;ない"), "s せ せn 千 千n 千な 千ない");
  equal(show("sen", "千|せん"), "s せ 千");
  equal(
    show("kikakuga", "企|き;画|かく;が"),
    "k 企 企k 企か 企かk 企画 企画g 企画が",
  );
  equal(show("shinbun", "新|しん;聞|ぶん"), "s sh し しn 新b 新ぶ 新聞");
  equal(show("gakkou", "学|がっ;校|こう"), "g が がk 学k 学こ 学校");
  equal(show("gakkou", "学校|がっこう"), "g が がk がっk がっこ 学校");
  equal(show("ko-hi-", "コーヒー"), "k コ コー コーh コーヒ コーヒー");
  equal(show("silya", "社|しゃ"), "s し しl しly 社");
});

test("composes every phrase typed with romaji, in any spelling", async () => {
  const { words, compose } = await loadStrokeVocabulary(
    loadKeyboard(Layout.JA_ROMAJI, Geometry.HHKB_JP),
  );
  for (const word of words) {
    const list = [
      word.segments,
      ...word.particles.map(({ segments }) => [...word.segments, ...segments]),
    ];
    for (const segments of list) {
      const reading = toHiragana(segments.map(readingOf).join(""));
      const { units } = compose(segments);
      for (let n = 0; n < 12; n++) {
        const strokes = units
          .map(({ spellings }) => spellings[n % spellings.length])
          .join("");
        equal(
          composePhrase(strokes, segments),
          segments.map(({ text }) => text).join(""),
        );
        for (let i = 1; i < strokes.length; i++) {
          const { kana } = composeRomaji(strokes.slice(0, i));
          isTrue(reading.startsWith(kana), `${strokes} ${kana}`);
        }
      }
    }
  }
});
