import { type GeometryDict } from "../types.ts";

// MacBook JIS (2026): 79 keys and Touch ID. Control left of A, Caps Lock at
// the bottom left, a tall Enter, half-height arrow keys.
export const MACBOOK_JIS: GeometryDict = {
  Escape: {
    x: 0,
    y: 0,
    w: 1.5,
    h: 1,
    labels: [
      {
        text: "Esc",
      },
    ],
  },
  F1: {
    x: 1.5,
    y: 0,
    labels: [
      {
        text: "F1",
      },
    ],
  },
  F2: {
    x: 2.5,
    y: 0,
    labels: [
      {
        text: "F2",
      },
    ],
  },
  F3: {
    x: 3.5,
    y: 0,
    labels: [
      {
        text: "F3",
      },
    ],
  },
  F4: {
    x: 4.5,
    y: 0,
    labels: [
      {
        text: "F4",
      },
    ],
  },
  F5: {
    x: 5.5,
    y: 0,
    labels: [
      {
        text: "F5",
      },
    ],
  },
  F6: {
    x: 6.5,
    y: 0,
    labels: [
      {
        text: "F6",
      },
    ],
  },
  F7: {
    x: 7.5,
    y: 0,
    labels: [
      {
        text: "F7",
      },
    ],
  },
  F8: {
    x: 8.5,
    y: 0,
    labels: [
      {
        text: "F8",
      },
    ],
  },
  F9: {
    x: 9.5,
    y: 0,
    labels: [
      {
        text: "F9",
      },
    ],
  },
  F10: {
    x: 10.5,
    y: 0,
    labels: [
      {
        text: "F10",
      },
    ],
  },
  F11: {
    x: 11.5,
    y: 0,
    labels: [
      {
        text: "F11",
      },
    ],
  },
  F12: {
    x: 12.5,
    y: 0,
    labels: [
      {
        text: "F12",
      },
    ],
  },
  Power: {
    x: 13.5,
    y: 0,
  },
  Digit1: {
    x: 0,
    y: 1,
    w: 1.25,
    h: 1,
    zones: ["pinky", "left", "digit"],
  },
  Digit2: {
    x: 1.25,
    y: 1,
    zones: ["ring", "left", "digit"],
  },
  Digit3: {
    x: 2.25,
    y: 1,
    zones: ["middle", "left", "digit"],
  },
  Digit4: {
    x: 3.25,
    y: 1,
    zones: ["leftIndex", "left", "digit"],
  },
  Digit5: {
    x: 4.25,
    y: 1,
    zones: ["leftIndex", "left", "digit"],
  },
  Digit6: {
    x: 5.25,
    y: 1,
    zones: ["rightIndex", "right", "digit"],
  },
  Digit7: {
    x: 6.25,
    y: 1,
    zones: ["rightIndex", "right", "digit"],
  },
  Digit8: {
    x: 7.25,
    y: 1,
    zones: ["middle", "right", "digit"],
  },
  Digit9: {
    x: 8.25,
    y: 1,
    zones: ["ring", "right", "digit"],
  },
  Digit0: {
    x: 9.25,
    y: 1,
    zones: ["pinky", "right", "digit"],
  },
  Minus: {
    x: 10.25,
    y: 1,
    zones: ["pinky", "right", "digit"],
  },
  Equal: {
    x: 11.25,
    y: 1,
    zones: ["pinky", "right", "digit"],
  },
  IntlYen: {
    x: 12.25,
    y: 1,
    zones: ["pinky", "right", "digit"],
  },
  Backspace: {
    x: 13.25,
    y: 1,
    w: 1.25,
    h: 1,
    labels: [
      {
        text: "Back",
      },
      {
        text: "space",
      },
    ],
    zones: ["pinky", "right", "digit"],
  },
  Tab: {
    x: 0,
    y: 2,
    w: 1,
    h: 1,
    labels: [
      {
        text: "Tab",
      },
    ],
    zones: ["pinky", "left", "top"],
  },
  KeyQ: {
    x: 1,
    y: 2,
    zones: ["pinky", "left", "top"],
  },
  KeyW: {
    x: 2,
    y: 2,
    zones: ["ring", "left", "top"],
  },
  KeyE: {
    x: 3,
    y: 2,
    zones: ["middle", "left", "top"],
  },
  KeyR: {
    x: 4,
    y: 2,
    zones: ["leftIndex", "left", "top"],
  },
  KeyT: {
    x: 5,
    y: 2,
    zones: ["leftIndex", "left", "top"],
  },
  KeyY: {
    x: 6,
    y: 2,
    zones: ["rightIndex", "right", "top"],
  },
  KeyU: {
    x: 7,
    y: 2,
    zones: ["rightIndex", "right", "top"],
  },
  KeyI: {
    x: 8,
    y: 2,
    zones: ["middle", "right", "top"],
  },
  KeyO: {
    x: 9,
    y: 2,
    zones: ["ring", "right", "top"],
  },
  KeyP: {
    x: 10,
    y: 2,
    zones: ["pinky", "right", "top"],
  },
  BracketLeft: {
    x: 11,
    y: 2,
    zones: ["pinky", "right", "top"],
  },
  BracketRight: {
    x: 12,
    y: 2,
    zones: ["pinky", "right", "top"],
  },
  Enter: {
    x: 13,
    y: 2,
    w: 1.5,
    h: 2,
    labels: [
      {
        text: "Enter",
      },
    ],
    shape: "m 0 0 l 0 38 l 10 0 l 0 40 l 48 0 l 0 -78 z",
    zones: ["pinky", "right", "top"],
  },
  ControlLeft: {
    x: 0,
    y: 3,
    w: 1.25,
    h: 1,
    labels: [
      {
        text: "Ctrl",
      },
    ],
    zones: ["pinky", "left", "home"],
  },
  KeyA: {
    x: 1.25,
    y: 3,
    zones: ["pinky", "left", "home"],
  },
  KeyS: {
    x: 2.25,
    y: 3,
    zones: ["ring", "left", "home"],
  },
  KeyD: {
    x: 3.25,
    y: 3,
    zones: ["middle", "left", "home"],
  },
  KeyF: {
    x: 4.25,
    y: 3,
    zones: ["leftIndex", "left", "home"],
    homing: true,
  },
  KeyG: {
    x: 5.25,
    y: 3,
    zones: ["leftIndex", "left", "home"],
  },
  KeyH: {
    x: 6.25,
    y: 3,
    zones: ["rightIndex", "right", "home"],
  },
  KeyJ: {
    x: 7.25,
    y: 3,
    zones: ["rightIndex", "right", "home"],
    homing: true,
  },
  KeyK: {
    x: 8.25,
    y: 3,
    zones: ["middle", "right", "home"],
  },
  KeyL: {
    x: 9.25,
    y: 3,
    zones: ["ring", "right", "home"],
  },
  Semicolon: {
    x: 10.25,
    y: 3,
    zones: ["pinky", "right", "home"],
  },
  Quote: {
    x: 11.25,
    y: 3,
    zones: ["pinky", "right", "home"],
  },
  Backslash: {
    x: 12.25,
    y: 3,
    zones: ["pinky", "right", "home"],
  },
  ShiftLeft: {
    x: 0,
    y: 4,
    w: 1.75,
    h: 1,
    labels: [
      {
        text: "Shift",
      },
    ],
    zones: ["pinky", "left", "bottom"],
  },
  KeyZ: {
    x: 1.75,
    y: 4,
    zones: ["pinky", "left", "bottom"],
  },
  KeyX: {
    x: 2.75,
    y: 4,
    zones: ["ring", "left", "bottom"],
  },
  KeyC: {
    x: 3.75,
    y: 4,
    zones: ["middle", "left", "bottom"],
  },
  KeyV: {
    x: 4.75,
    y: 4,
    zones: ["leftIndex", "left", "bottom"],
  },
  KeyB: {
    x: 5.75,
    y: 4,
    zones: ["leftIndex", "left", "bottom"],
  },
  KeyN: {
    x: 6.75,
    y: 4,
    zones: ["rightIndex", "right", "bottom"],
  },
  KeyM: {
    x: 7.75,
    y: 4,
    zones: ["rightIndex", "right", "bottom"],
  },
  Comma: {
    x: 8.75,
    y: 4,
    zones: ["middle", "right", "bottom"],
  },
  Period: {
    x: 9.75,
    y: 4,
    zones: ["ring", "right", "bottom"],
  },
  Slash: {
    x: 10.75,
    y: 4,
    zones: ["pinky", "right", "bottom"],
  },
  IntlRo: {
    x: 11.75,
    y: 4,
    zones: ["pinky", "right", "bottom"],
  },
  ShiftRight: {
    x: 12.75,
    y: 4,
    w: 1.75,
    h: 1,
    labels: [
      {
        text: "Shift",
      },
    ],
    zones: ["pinky", "right", "bottom"],
  },
  CapsLock: {
    x: 0,
    y: 5,
    w: 1,
    h: 1,
    labels: [
      {
        text: "Caps",
      },
      {
        text: "Lock",
      },
    ],
    zones: ["pinky", "left", "bottom"],
  },
  AltLeft: {
    x: 1,
    y: 5,
    w: 1,
    h: 1,
    labels: [
      {
        text: "⌥",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
    zones: ["pinky", "left", "bottom"],
  },
  MetaLeft: {
    x: 2,
    y: 5,
    w: 1.25,
    h: 1,
    labels: [
      {
        text: "⌘",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
    zones: ["thumb", "left", "bottom"],
  },
  Lang2: {
    x: 3.25,
    y: 5,
    w: 1.25,
    h: 1,
    labels: [
      {
        text: "英数",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
    zones: ["thumb", "left", "bottom"],
  },
  Space: {
    x: 4.5,
    y: 5,
    w: 3.5,
    h: 1,
    zones: ["thumb", "right", "bottom"],
  },
  Lang1: {
    x: 8,
    y: 5,
    w: 1.25,
    h: 1,
    labels: [
      {
        text: "かな",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
    zones: ["thumb", "right", "bottom"],
  },
  MetaRight: {
    x: 9.25,
    y: 5,
    w: 1.25,
    h: 1,
    labels: [
      {
        text: "⌘",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
    zones: ["thumb", "right", "bottom"],
  },
  Fn: {
    x: 10.5,
    y: 5,
    w: 1,
    h: 1,
    labels: [
      {
        text: "Fn",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
    zones: ["pinky", "right", "bottom"],
  },
  ArrowLeft: {
    x: 11.5,
    y: 5.5,
    w: 1,
    h: 0.5,
    labels: [
      {
        text: "←",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
  },
  ArrowUp: {
    x: 12.5,
    y: 5,
    w: 1,
    h: 0.5,
    labels: [
      {
        text: "↑",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
  },
  ArrowDown: {
    x: 12.5,
    y: 5.5,
    w: 1,
    h: 0.5,
    labels: [
      {
        text: "↓",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
  },
  ArrowRight: {
    x: 13.5,
    y: 5.5,
    w: 1,
    h: 0.5,
    labels: [
      {
        text: "→",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
  },
};
