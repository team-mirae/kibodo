import { test } from "node:test";
import { Layout } from "@keybr/keyboard";
import { Result, SpeedUnit, TextType } from "@keybr/result";
import { Histogram } from "@keybr/textinput";
import { equal } from "rich-assert";
import { formatSpeed, rawSpeed, topSpeed, totalAmount } from "./speed.ts";

test("raw CPM is characters over minutes", () => {
  equal(rawSpeed(SpeedUnit.CPM, { length: 300, words: 60, time: 60000 }), 300);
  equal(rawSpeed(SpeedUnit.CPM, { length: 150, words: 30, time: 30000 }), 300);
  equal(rawSpeed(SpeedUnit.CPM, { length: 10, words: 2, time: 0 }), 0);
});

test("raw WPM counts actual words, not five-character words", () => {
  // 40 words of 7 characters each, plus spaces, in one minute.
  equal(rawSpeed(SpeedUnit.WPM, { length: 319, words: 40, time: 60000 }), 40);
  equal(rawSpeed(SpeedUnit.WPM, { length: 50, words: 10, time: 30000 }), 20);
});

test("aggregate over lessons sums raw amounts", () => {
  const amount = totalAmount([
    { length: 100, words: 20, time: 20000 },
    { length: 200, words: 40, time: 40000 },
  ]);
  equal(amount.length, 300);
  equal(amount.words, 60);
  equal(amount.time, 60000);
  equal(rawSpeed(SpeedUnit.CPM, amount), 300);
  equal(rawSpeed(SpeedUnit.WPM, amount), 60);
});

test("top speed", () => {
  equal(
    topSpeed(SpeedUnit.CPM, [
      { length: 100, words: 20, time: 30000 },
      { length: 100, words: 20, time: 20000 },
    ]),
    300,
  );
  equal(formatSpeed(1284.4), "1,284");
});

test("result speed matches the unit", () => {
  const result = new Result(
    Layout.EN_JP,
    TextType.GENERATED,
    0,
    /* length= */ 120,
    /* time= */ 24000,
    /* errors= */ 0,
    new Histogram([
      { codePoint: 0x0020, hitCount: 19, missCount: 0, timeToType: 200 },
    ]),
  );
  equal(result.words, 20);
  equal(SpeedUnit.CPM.speed(result), 300);
  equal(SpeedUnit.WPM.speed(result), 50);
  equal(result.speed, 300);
});
