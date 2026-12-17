import { test } from "node:test";
import { equal, isTrue } from "rich-assert";
import { corpora, findCorpus, loadCorpus, passageCaption } from "./index.ts";

test("every corpus loads with typeable passages", async () => {
  for (const info of corpora) {
    const corpus = await loadCorpus(info.id);
    equal(corpus.id, info.id);
    isTrue(corpus.passages.length > 1000);
    for (const { text } of corpus.passages) {
      isTrue(/^[\x20-\x7e]+$/.test(text), text);
      isTrue(!/\s{2}/.test(text), text);
      isTrue(text.length >= 80 && text.length <= 420, text);
    }
  }
});

test("unknown corpus falls back to the first", () => {
  equal(findCorpus("nope").id, corpora[0].id);
});

test("caption", () => {
  equal(
    passageCaption({
      section: "Item 1.01",
      title: "The Division of Labor",
      text: "",
    }),
    "Item 1.01 · The Division of Labor",
  );
  equal(
    passageCaption({ section: "", title: "Public Debt", text: "" }),
    "Public Debt",
  );
});
