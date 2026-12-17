import { type LessonKeys } from "@keybr/lesson";
import { type KeyStatsMap, type Result, timeToSpeed } from "@keybr/result";
import { type CodePoint } from "@keybr/unicode";

export type KeyRow = {
  readonly codePoint: CodePoint;
  readonly label: string;
  /** Raw per-key speed in characters per minute, if typed at all. */
  readonly cpm: number | null;
  /** Hits over all presses, 0..1, if typed at all. */
  readonly accuracy: number | null;
  readonly included: boolean;
};

export function keyRows(
  keyStatsMap: KeyStatsMap,
  lessonKeys: LessonKeys,
): KeyRow[] {
  const included = new Set(
    lessonKeys.findIncludedKeys().map(({ letter }) => letter.codePoint),
  );
  const rows: KeyRow[] = [];
  for (const { letter, samples, timeToType } of keyStatsMap) {
    let hits = 0;
    let misses = 0;
    for (const sample of samples) {
      hits += sample.hitCount;
      misses += sample.missCount;
    }
    rows.push({
      codePoint: letter.codePoint,
      label: letter.label.toLowerCase(),
      cpm: timeToType != null ? timeToSpeed(timeToType) : null,
      accuracy: hits + misses > 0 ? hits / (hits + misses) : null,
      included: included.has(letter.codePoint),
    });
  }
  return rows;
}

/** Letters typed slower than the target speed. */
export function slowKeys(
  rows: readonly KeyRow[],
  target: number,
): Set<CodePoint> {
  return new Set(
    rows
      .filter(({ cpm, included }) => included && cpm != null && cpm < target)
      .map(({ codePoint }) => codePoint),
  );
}

export function lessonsSince(
  results: readonly Result[],
  since: number,
): number {
  let count = 0;
  for (const { timeStamp } of results) {
    if (timeStamp >= since) {
      count++;
    }
  }
  return count;
}

export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatDate(timeStamp: number): string {
  return new Date(timeStamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
