// Selects the Korean words.
//
//   node scripts/build-ko.mjs <ko-frequency-2026.tsv>
//
// The list is https://shiberu.app/data/frequency/ko-frequency-2026.tsv. It
// has no parts of speech, so names, places, profanity, grim words and the
// leftovers of its analyzer are listed by hand in exclude-ko.txt.
import { readFileSync, writeFileSync } from "node:fs";

const [path] = process.argv.slice(2);
if (path == null) {
  throw new Error("Usage: build-ko.mjs <ko-frequency-2026.tsv>");
}

const count = 3000;

/** Words of one syllable are mostly endings and counters, so pick them. */
const short = new Set(
  (
    "말 돈 집 물 손 눈 앞 뒤 위 밖 안 옆 길 문 몸 꿈 힘 책 글 차 배 별 달 해 밤 낮 봄 꽃 산 강 " +
    "땅 빛 불 비 옷 밥 국 빵 떡 술 잔 병 컵 칼 코 입 귀 발 목 등 뼈 피 볼 턱 이마 혀 팔 새 소 닭 말 곰 " +
    "뱀 개 벌 꿀 콩 쌀 밭 논 숲 들 섬 벽 방 창 층 줄 끈 천 실 바늘 못 금 은 철 돌 흙 모래 먼지 공 " +
    "팀 춤 노래 시 답 뜻 법 값 일 삶 벗 짝 딸 아들 왕 님 셋 넷 둘 열 백 천 만 종 북 펜 붓 잎 뿌리 씨 " +
    "싹 풀 감 귤 배 밤 무 파 김 죽 꿀 탑 역 표 짐 덕 복 정 꾀 틈 곳 때 해 곁 속 끝 겉 늘 잘 꼭 더 또 곧 좀 다"
  ).split(" "),
);

const excluded = new Set(
  readFileSync(new URL("./exclude-ko.txt", import.meta.url), "utf8")
    .split(/\s+/)
    .filter((word) => word !== ""),
);

/** Nationalities, and everything named after a country or capital. */
const excludedPattern = /국인$|일본|한국|미국|서울|독일|중국|북한|살인|성폭/;

const words = [];
for (const line of readFileSync(path, "utf8").split("\n").slice(1)) {
  const [, word] = line.split("\t");
  if (
    word != null &&
    /^[가-힣]{1,7}$/.test(word) &&
    (word.length > 1 || short.has(word)) &&
    !excluded.has(word) &&
    !excludedPattern.test(word) &&
    words.length < count
  ) {
    words.push(word);
  }
}
writeFileSync(
  new URL("../lib/data/words-ko.json", import.meta.url),
  JSON.stringify(words, null, 2) + "\n",
);
console.log("total", words.length);
