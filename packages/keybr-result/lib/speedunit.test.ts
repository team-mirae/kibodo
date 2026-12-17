import { describe, test } from "node:test";
import { Layout } from "@keybr/keyboard";
import { Histogram } from "@keybr/textinput";
import { equal, throws } from "rich-assert";
import { countWords, Result } from "./result.ts";
import { SpeedUnit } from "./speedunit.ts";
import { TextType } from "./texttype.ts";

describe("raw speed", () => {
  test("characters per minute", () => {
    // 300 characters in 60 seconds.
    equal(SpeedUnit.CPM.speed({ length: 300, words: 1, time: 60000 }), 300);
    // 150 characters in 30 seconds.
    equal(SpeedUnit.CPM.speed({ length: 150, words: 1, time: 30000 }), 300);
    equal(SpeedUnit.CPS.speed({ length: 150, words: 1, time: 30000 }), 5);
  });

  test("words per minute counts actual words, not characters / 5", () => {
    // 40 words of 7 characters each, 280 characters in 60 seconds.
    equal(SpeedUnit.WPM.speed({ length: 280, words: 40, time: 60000 }), 40);
    // The same text as five-character "words" would have been 56 wpm.
    equal(SpeedUnit.WPM.speed({ length: 280, words: 40, time: 30000 }), 80);
    equal(SpeedUnit.WPS.speed({ length: 280, words: 40, time: 20000 }), 2);
  });

  test("zero time", () => {
    equal(SpeedUnit.CPM.speed({ length: 10, words: 2, time: 0 }), 0);
    equal(SpeedUnit.WPM.speed({ length: 10, words: 2, time: 0 }), 0);
  });

  test("no character to word conversion", () => {
    equal(SpeedUnit.CPM.measure(300), 300);
    equal(SpeedUnit.CPS.measure(300), 5);
    throws(() => SpeedUnit.WPM.measure(300));
  });

  test("result speed is raw", () => {
    const histogram = new Histogram([
      { codePoint: 0x0020, hitCount: 3, missCount: 0, timeToType: 200 },
      { codePoint: 0x0061, hitCount: 8, missCount: 0, timeToType: 200 },
      { codePoint: 0x0062, hitCount: 4, missCount: 1, timeToType: 200 },
    ]);
    const result = new Result(
      Layout.EN_JP,
      TextType.GENERATED,
      0,
      /* length= */ 16,
      /* time= */ 4000,
      /* errors= */ 1,
      histogram,
    );
    equal(countWords(16, histogram), 4);
    equal(result.words, 4);
    equal(result.speed, 240);
    equal(SpeedUnit.CPM.speed(result), 240);
    equal(SpeedUnit.WPM.speed(result), 60);
  });
});
