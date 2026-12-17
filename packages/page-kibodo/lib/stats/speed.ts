import { SpeedUnit, type TypedAmount } from "@keybr/result";

/** Sums what was typed over several lessons. */
export function totalAmount(results: Iterable<TypedAmount>): TypedAmount {
  let length = 0;
  let words = 0;
  let time = 0;
  for (const result of results) {
    length += result.length;
    words += result.words;
    time += result.time;
  }
  return { length, words, time };
}

/**
 * The raw speed of one lesson, or of several lessons taken together, in the
 * given unit: characters or actual words over the elapsed time, no smoothing.
 */
export function rawSpeed(unit: SpeedUnit, amount: TypedAmount): number {
  return unit.speed(amount);
}

/** The best single-lesson raw speed. */
export function topSpeed(
  unit: SpeedUnit,
  results: Iterable<TypedAmount>,
): number {
  let top = 0;
  for (const result of results) {
    top = Math.max(top, unit.speed(result));
  }
  return top;
}

export function formatNumber(value: number, fractionDigits = 0): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function formatSpeed(value: number): string {
  return formatNumber(Math.round(value));
}

export function unitLabel(unit: SpeedUnit): string {
  return unit.id;
}

/** Per-key speeds come from time-to-type and only exist in characters. */
export function keySpeedLabel(cpm: number): string {
  return `${formatNumber(Math.round(cpm))} ${SpeedUnit.CPM.id}`;
}
