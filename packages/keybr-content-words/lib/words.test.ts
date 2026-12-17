import { test } from "node:test";
import { Language } from "@keybr/keyboard";
import { equal, fail, isTrue, notEqual } from "rich-assert";
import { loadWordList } from "./load.ts";

for (const language of Language.ALL) {
  test(`words:${language}`, async () => {
    const words = await loadWordList(language);
    isTrue(words.length > 1500);
    const unique = new Set();
    for (const word of words) {
      if (!language.test(word)) {
        fail(`Extraneous word "${word}"`);
      }
      if (unique.has(word)) {
        fail(`Duplicate word "${word}"`);
      }
      unique.add(word);
    }
  });
}

test("english vocabulary switch", async () => {
  const modern = await loadWordList(Language.EN);
  const classic = await loadWordList(Language.EN, { classic: true });
  notEqual(modern, classic);
  equal(modern, await loadWordList(Language.EN, { classic: false }));
  equal(classic[0], "the");
  equal(modern[0], "aardvark");
  isTrue(classic.length > 1500);
  isTrue(modern.length > 1500);
  // Other languages ignore the switch.
  equal(
    await loadWordList(Language.DE),
    await loadWordList(Language.DE, { classic: true }),
  );
});
