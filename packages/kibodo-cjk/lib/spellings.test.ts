import { test } from "node:test";
import { Geometry, Layout, loadKeyboard } from "@keybr/keyboard";
import { deepEqual, equal, isTrue } from "rich-assert";
import { hangulLabel, hangulUnits } from "./hangul.ts";
import { kanaUnits } from "./kana.ts";
import { romajiUnits } from "./romaji.ts";

const first = (units: ReturnType<typeof romajiUnits>) =>
  units.map(({ spellings }) => spellings[0]).join("|");

test("kana", () => {
  equal(first(kanaUnits("がっこう")), "か゛|っ|こ|う");
  equal(first(kanaUnits("パーティー")), "は゜|ー|て|ぃ|ー");
  equal(first(kanaUnits("本を".replace("本", "ほん"))), "ほ|ん|を");
});

test("romaji", () => {
  equal(first(romajiUnits("がっこうへ")), "ga|kko|u|he");
  equal(first(romajiUnits("しんぶん を")), "shi|nbu|n |wo");
  equal(first(romajiUnits("きんえん")), "ki|nne|n");
  equal(first(romajiUnits("コンピューター")), "ko|npyu|-|ta|-");
  equal(first(romajiUnits("まっちゃ")), "ma|ccha");
  equal(first(romajiUnits("こんにちは")), "ko|nnni|chi|ha");
});

test("romaji alternatives", () => {
  const spellings = (kana: string) => romajiUnits(kana)[0].spellings;
  deepEqual(spellings("し"), ["shi", "si", "ci"]);
  deepEqual(spellings("つ"), ["tsu", "tu"]);
  for (const v of ["sha", "sya", "shixya", "silya"]) {
    isTrue(spellings("しゃ").includes(v), v);
  }
  for (const v of ["nka", "nnka", "xnka"]) {
    isTrue(spellings("んか").includes(v), v);
  }
  for (const v of ["ttya", "ccha", "xtucha"]) {
    isTrue(spellings("っちゃ").includes(v), v);
  }
  isTrue(!spellings("んな").includes("nna"));
});

test("sizes add up to the length of the reading", () => {
  const text = "しんぶんしゃ の きっぷ";
  equal(
    romajiUnits(text).reduce((sum, { size }) => sum + size, 0),
    text.length,
  );
});

test("hangul", () => {
  const labels = (layout: Layout, text: string) => {
    const keyboard = loadKeyboard(layout, Geometry.HHKB_JP);
    return hangulUnits(
      text,
      layout,
      (stroke) => keyboard.getCombo(stroke.codePointAt(0)!) != null,
    ).map(({ spellings }) =>
      spellings.map((spelling) =>
        [...spelling].map((c) => hangulLabel(c.codePointAt(0)!) ?? c).join(""),
      ),
    );
  };
  deepEqual(labels(Layout.KO_2SET, "값 꽈"), [["ㄱㅏㅂㅅ"], [" "], ["ㄲㅗㅏ"]]);
  deepEqual(labels(Layout.KO_3SET_NOSHIFT, "값"), [["ㄱㅏㅂㅅ"]]);
  deepEqual(labels(Layout.KO_3SET_390, "값"), [["ㄱㅏㅄ", "ㄱㅏㅂㅅ"]]);
  deepEqual(labels(Layout.KO_3SET_FINAL, "까"), [["ㄱㄱㅏ"]]);
});

test("3-set compound vowels use the second ㅗ, but accept the first", () => {
  const keyboard = loadKeyboard(Layout.KO_3SET_390, Geometry.HHKB_JP);
  const spell = (text: string) =>
    hangulUnits(
      text,
      Layout.KO_3SET_390,
      (stroke) => keyboard.getCombo(stroke.codePointAt(0)!) != null,
    )[0].spellings.map((spelling) =>
      [...spelling].map((c) => keyboard.getCombo(c.codePointAt(0)!)!.id).join(),
    );
  deepEqual(spell("과"), ["KeyK,Slash,KeyF", "KeyK,KeyV,KeyF"]);
  deepEqual(spell("고"), ["KeyK,KeyV", "KeyK,Slash"]);
});
