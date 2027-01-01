import { type Letter } from "@keybr/phonetic-model";
import { type KeyStatsMap } from "@keybr/result";
import { type Settings } from "@keybr/settings";
import { LessonKey, LessonKeys } from "./key.ts";
import { lessonProps } from "./settings.ts";
import { Target } from "./target.ts";

/**
 * Decides which keys a guided lesson includes: the first few letters, then
 * one more every time all the included ones reach the target speed. Focuses
 * on the slowest of them.
 */
export function selectLessonKeys(
  settings: Settings,
  letters: readonly Letter[],
  keyStatsMap: KeyStatsMap,
  minSize: number = 6,
): LessonKeys {
  const alphabetSize = settings.get(lessonProps.guided.alphabetSize);
  const recoverKeys = settings.get(lessonProps.guided.recoverKeys);

  const maxSize =
    minSize + Math.round((letters.length - minSize) * alphabetSize);

  const target = new Target(settings);

  const lessonKeys = new LessonKeys(
    letters.map((letter) => LessonKey.from(keyStatsMap.get(letter), target)),
  );

  for (const lessonKey of lessonKeys) {
    const includedKeys = lessonKeys.findIncludedKeys();

    if (includedKeys.length < minSize) {
      // Meet the minimal required alphabet size.
      lessonKeys.include(lessonKey.letter);
      continue;
    }

    if (includedKeys.length < maxSize) {
      // Meet the maximal required alphabet size.
      lessonKeys.force(lessonKey.letter);
      continue;
    }

    if ((lessonKey.bestConfidence ?? 0) >= 1) {
      // Must include all confident keys.
      lessonKeys.include(lessonKey.letter);
      continue;
    }

    if (recoverKeys) {
      if (includedKeys.every((key) => (key.confidence ?? 0) >= 1)) {
        // Include a new key only when all the previous keys
        // are now above the target speed.
        lessonKeys.include(lessonKey.letter);
        continue;
      }
    } else {
      if (includedKeys.every((key) => (key.bestConfidence ?? 0) >= 1)) {
        // Include a new key only when all the previous keys
        // were once above the target speed.
        lessonKeys.include(lessonKey.letter);
        continue;
      }
    }
  }

  // Find the least confident of all included keys and focus on it.
  const confidenceOf = (key: LessonKey): number => {
    return recoverKeys ? (key.confidence ?? 0) : (key.bestConfidence ?? 0);
  };
  const weakestKeys = lessonKeys
    .findIncludedKeys()
    .filter((key) => confidenceOf(key) < 1)
    .sort((a, b) => confidenceOf(a) - confidenceOf(b));
  if (weakestKeys.length > 0) {
    lessonKeys.focus(weakestKeys[0].letter);
  }

  return lessonKeys;
}
