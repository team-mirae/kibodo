// Selects the Japanese words and sorts them by the particles they accept.
//
//   node scripts/build-ja.mjs <JMdict_e> <JmdictFurigana.json>
//
// JMdict_e is https://www.edrdg.org/pub/Nihongo/JMdict_e.gz, unpacked.
// JmdictFurigana.json is from https://github.com/Doublevil/JmdictFurigana.
import { readFileSync, writeFileSync } from "node:fs";

const [jmdictPath, furiganaPath] = process.argv.slice(2);
if (furiganaPath == null) {
  throw new Error("Usage: build-ja.mjs <JMdict_e> <JmdictFurigana.json>");
}

const lists = JSON.parse(
  readFileSync(new URL("./classes-ja.json", import.meta.url), "utf8"),
);
const listOf = (name) => new Set(lists[name].split(" "));
const [places, times, relatives, people, suruPeople, excluded] = [
  "place",
  "time",
  "relative",
  "person",
  "suruPeople",
  "exclude",
].map(listOf);

// Grim, military, or tied to one country.
const excludedPattern =
  /[殺死核爆軍兵囚虜屍拷虐墓癌麻韓欧皇邦靖０-９Ａ-Ｚ]|日本|米国|中国|朝鮮/;
// People by their suffix, where the reading agrees.
const personPattern =
  /(.者\|しゃ|員\|いん|人\|じん|人\|にん|家\|か|師\|し|士\|し|官\|かん|手\|しゅ)$/;

/** The highest nfXX group per class, 500 words each by news frequency. */
const limits = { noun: 3, suru: 4, na: 10, verb: 24 };
/** Everyday words are rare in the news, so short ones have no limit. */
const everydayLengths = { noun: 5, verb: 3 };

const furigana = new Map(
  JSON.parse(readFileSync(furiganaPath, "utf8").replace(/^\ufeff/, "")).map(
    (entry) => [`${entry.text}|${entry.reading}`, entry.furigana],
  ),
);

function* entries(xml) {
  for (const [, body] of xml.matchAll(/<entry>(.*?)<\/entry>/gs)) {
    const all = (text, tag) =>
      [...text.matchAll(new RegExp(`<${tag}>(.*?)</${tag}>`, "gs"))].map(
        (match) => match[1],
      );
    const [kanji] = all(body, "k_ele");
    const [reading] = all(body, "r_ele");
    const [sense] = all(body, "sense");
    const pri = [
      ...(kanji != null ? all(kanji, "ke_pri") : []),
      ...all(reading, "re_pri"),
    ];
    const entity = (v) => v.replace(/^&(.*);$/, "$1");
    yield {
      kanji: kanji != null ? all(kanji, "keb")[0] : null,
      reading: all(reading, "reb")[0],
      pri,
      pos: all(sense, "pos").map(entity),
      misc: all(sense, "misc").map(entity),
    };
  }
}

const skippedMisc = new Set(
  "vulg derog sens X arch obs rare dated sl col abbr hist".split(" "),
);

function kindOf(pos) {
  if (pos.some((tag) => /^v/.test(tag) && !/^(vs|vt|vi)$/.test(tag))) {
    return "verb";
  }
  if (pos.includes("adj-i")) {
    return "adjective";
  }
  if (pos.includes("vs") && pos.includes("n")) {
    return "suru";
  }
  if (pos.includes("adj-na")) {
    return "na";
  }
  if (pos.includes("n")) {
    return "noun";
  }
  return pos.includes("adv") ? "adverb" : null;
}

/** E.g. "大人|おとな;買|が;い", where kana has no reading of its own. */
function format(text, reading) {
  if (text === reading) {
    return text;
  }
  const list = furigana.get(`${text}|${reading}`);
  if (list == null) {
    return null;
  }
  return list
    .map(({ ruby, rt }) => (rt != null ? `${ruby}|${rt}` : ruby))
    .join(";");
}

function classOf(kind, text, word) {
  if (relatives.has(text)) {
    return "relative";
  }
  if (times.has(text)) {
    return "time";
  }
  if (suruPeople.has(text) || people.has(text)) {
    return "person";
  }
  if (kind !== "noun") {
    return kind;
  }
  if (places.has(text)) {
    return "place";
  }
  return personPattern.test(word) ? "person" : "thing";
}

const selected = [];
for (const entry of entries(readFileSync(jmdictPath, "utf8"))) {
  const { kanji, reading, pri, pos, misc } = entry;
  const kind = kindOf(pos);
  const { length } = reading;
  if (
    kind == null ||
    !pri.includes("ichi1") ||
    misc.some((tag) => skippedMisc.has(tag)) ||
    length < 2 ||
    length > 8 ||
    !/^[ぁ-ゖァ-ヶー]+$/.test(reading)
  ) {
    continue;
  }
  const text = kanji == null || misc.includes("uk") ? reading : kanji;
  const nf = Number(pri.find((tag) => /^nf/.test(tag))?.substring(2) ?? 99);
  const limit = limits[kind] ?? 99;
  const everyday = nf > 24 && length <= (everydayLengths[kind] ?? 0);
  const listed = [places, times, relatives, people].some((l) => l.has(text));
  if (
    (nf > limit && !everyday && !listed) ||
    excluded.has(text) ||
    excludedPattern.test(text)
  ) {
    continue;
  }
  const word = format(text, reading);
  if (word != null) {
    selected.push({ text, nf, word, type: classOf(kind, text, word) });
  }
}

const words = {};
const seen = new Set();
for (const { text, word, type } of selected.sort((a, b) => a.nf - b.nf)) {
  if (!seen.has(text)) {
    seen.add(text);
    (words[type] ??= []).push(word);
  }
}
writeFileSync(
  new URL("../lib/data/words-ja.json", import.meta.url),
  JSON.stringify(words, null, 2) + "\n",
);
for (const [type, list] of Object.entries(words)) {
  console.log(type, list.length);
}
console.log("total", seen.size);
