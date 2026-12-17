import {
  type Keyboard,
  KeyCharacters,
  type KeyId,
  type KeyShape,
  type ZoneId,
} from "@keybr/keyboard";
import { type CodePoint } from "@keybr/unicode";

/** Key size and gap in SVG units, the same units as the geometry paths. */
export const keySize = 40;
export const keyGap = 2;
export const framePadding = 3;

export type KeyState = {
  readonly id: KeyId;
  readonly shape: KeyShape;
  /** The Latin legend in the top-left corner. */
  readonly label: string;
  /** The JIS kana legend in the bottom-right corner, if any. */
  readonly kana: string | null;
  /** A modifier or other non-character key. */
  readonly modifier: boolean;
  /** A letter key which the lesson has not included yet. */
  readonly dimmed: boolean;
  /** The key to press next, or the Shift held together with it. */
  readonly next: boolean;
  /** A homing key (F and J). */
  readonly homing: boolean;
  /** The finger which should press this key. */
  readonly finger: ZoneId | null;
};

export type KeyboardModelOptions = {
  /** The code point to type next, if any. */
  readonly next?: CodePoint | null;
  /** Letters included in the lesson; all other letters are dimmed. */
  readonly included?: ReadonlySet<CodePoint> | null;
  /** Always highlight the left Shift, even for keys in the left half. */
  readonly noRightShift?: boolean;
  /** Letters to mark in red, e.g. the slow keys of a heatmap. */
  readonly marked?: ReadonlySet<CodePoint> | null;
};

/** Returns the keys to press to type the given code point. */
export function keysFor(
  keyboard: Keyboard,
  codePoint: CodePoint,
  noRightShift: boolean,
): KeyId[] {
  const combo = keyboard.getCombo(codePoint);
  if (combo == null) {
    return [];
  }
  const keys: KeyId[] = [combo.id];
  if (combo.shift) {
    keys.push(shiftFor(keyboard, combo.id, noRightShift));
  }
  return keys;
}

/**
 * Selects the Shift key to hold with the given key: the one on the opposite
 * hand, or always the left one if right Shift is never used.
 */
export function shiftFor(
  keyboard: Keyboard,
  id: KeyId,
  noRightShift: boolean,
): KeyId {
  if (noRightShift) {
    return "ShiftLeft";
  }
  const shape = keyboard.getShape(id);
  if (shape != null && shape.hand === "left") {
    return "ShiftRight";
  }
  return "ShiftLeft";
}

export function keyStates(
  keyboard: Keyboard,
  {
    next = null,
    included = null,
    noRightShift = true,
    marked = null,
  }: KeyboardModelOptions,
): KeyState[] {
  const nextKeys = new Set(
    next != null ? keysFor(keyboard, next, noRightShift) : [],
  );
  const states: KeyState[] = [];
  for (const shape of keyboard.shapes.values()) {
    const letter = letterOf(shape);
    const modifier = !KeyCharacters.isCodePoint(shape.a);
    states.push({
      id: shape.id,
      shape,
      label: labelOf(shape),
      kana: kanaOf(shape),
      modifier,
      dimmed: included != null && letter != null && !included.has(letter),
      next:
        nextKeys.has(shape.id) ||
        (marked != null && letter != null && marked.has(letter)),
      homing: shape.homing,
      finger: shape.finger,
    });
  }
  return states;
}

function letterOf(shape: KeyShape): CodePoint | null {
  const { a } = shape;
  if (KeyCharacters.isCodePoint(a) && a >= 0x0061 && a <= 0x007a) {
    return a;
  }
  return null;
}

/** Short legends for keys whose full label does not fit a narrow key. */
const shortLabels: Readonly<Record<string, string>> = {
  Backspace: "BS",
  CapsLock: "Caps",
  IntlHanZen: "半/全",
  IntlHiraKata: "カナ",
};

export function labelOf(shape: KeyShape): string {
  const short = shortLabels[shape.id];
  if (short != null && shape.w < 1.5) {
    return short;
  }
  if (shape.labels.length > 0) {
    return shape.labels.map(({ text }) => text).join(" ");
  }
  const { a } = shape;
  if (shape.id === "Space") {
    return "";
  }
  if (KeyCharacters.isCodePoint(a)) {
    return String.fromCodePoint(a).toUpperCase();
  }
  return "";
}

/**
 * The kana printed on a JIS keyboard, by key. Fixed rather than taken from
 * the layout's characters, which leave out ー on ¥, put ○ where ゜ is
 * printed, and keep ろ in another slot.
 */
export const jisKana: Readonly<Record<string, string>> = {
  Digit1: "ぬ",
  Digit2: "ふ",
  Digit3: "あ",
  Digit4: "う",
  Digit5: "え",
  Digit6: "お",
  Digit7: "や",
  Digit8: "ゆ",
  Digit9: "よ",
  Digit0: "わ",
  Minus: "ほ",
  Equal: "へ",
  IntlYen: "ー",
  KeyQ: "た",
  KeyW: "て",
  KeyE: "い",
  KeyR: "す",
  KeyT: "か",
  KeyY: "ん",
  KeyU: "な",
  KeyI: "に",
  KeyO: "ら",
  KeyP: "せ",
  BracketLeft: "゛",
  BracketRight: "゜",
  KeyA: "ち",
  KeyS: "と",
  KeyD: "し",
  KeyF: "は",
  KeyG: "き",
  KeyH: "く",
  KeyJ: "ま",
  KeyK: "の",
  KeyL: "り",
  Semicolon: "れ",
  Quote: "け",
  Backslash: "む",
  KeyZ: "つ",
  KeyX: "さ",
  KeyC: "そ",
  KeyV: "ひ",
  KeyB: "こ",
  KeyN: "み",
  KeyM: "も",
  Comma: "ね",
  Period: "る",
  Slash: "め",
  IntlRo: "ろ",
};

export function kanaOf(shape: KeyShape): string | null {
  return jisKana[shape.id] ?? null;
}

/** The SVG outline of a key, in frame coordinates. */
export function keyPath(shape: KeyShape): string {
  const x = shape.x * keySize + framePadding;
  const y = shape.y * keySize + framePadding;
  if (shape.shape != null) {
    return `M ${x + 0.5} ${y + 0.5} ${shape.shape.replace(/^\s*m\s*0\s+0\s*/i, "")}`;
  }
  const w = shape.w * keySize - keyGap;
  const h = shape.h * keySize - keyGap;
  return `M ${x + 0.5} ${y + 0.5} h ${w - 1} v ${h - 1} h ${-(w - 1)} z`;
}

export function frameSize(keyboard: Keyboard): {
  readonly width: number;
  readonly height: number;
} {
  let cols = 0;
  let rows = 0;
  for (const shape of keyboard.shapes.values()) {
    cols = Math.max(cols, shape.x + shape.w);
    rows = Math.max(rows, shape.y + shape.h);
  }
  return {
    width: cols * keySize - keyGap + framePadding * 2,
    height: rows * keySize - keyGap + framePadding * 2,
  };
}

/**
 * Monochrome finger-zone shades from the paper/ink grey scale. Along a row
 * the zones run pinky, ring, middle, index | index, middle, ring, pinky, so
 * the shades alternate light and dark and the two index fingers differ.
 */
export const fingerShades: Readonly<Record<string, string>> = {
  pinky: "var(--zone-pinky)",
  ring: "var(--zone-ring)",
  middle: "var(--zone-middle)",
  leftIndex: "var(--zone-left-index)",
  rightIndex: "var(--zone-right-index)",
  thumb: "var(--zone-thumb)",
};
