import { type GeometryDict } from "../types.ts";

// REALFORCE RC1 JIS (82 keys), Control left of A.
export const REALFORCE_RC1_JIS: GeometryDict = {
  Escape: {
    x: 0,
    y: 0,
    labels: [
      {
        text: "Esc",
      },
    ],
  },
  F1: {
    x: 1.25,
    y: 0,
    labels: [
      {
        text: "F1",
      },
    ],
  },
  F2: {
    x: 2.25,
    y: 0,
    labels: [
      {
        text: "F2",
      },
    ],
  },
  F3: {
    x: 3.25,
    y: 0,
    labels: [
      {
        text: "F3",
      },
    ],
  },
  F4: {
    x: 4.25,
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
    x: 9.75,
    y: 0,
    labels: [
      {
        text: "F9",
      },
    ],
  },
  F10: {
    x: 10.75,
    y: 0,
    labels: [
      {
        text: "F10",
      },
    ],
  },
  F11: {
    x: 11.75,
    y: 0,
    labels: [
      {
        text: "F11",
      },
    ],
  },
  F12: {
    x: 12.75,
    y: 0,
    labels: [
      {
        text: "F12",
      },
    ],
  },
  Delete: {
    x: 14,
    y: 0,
    labels: [
      {
        text: "Del",
      },
    ],
  },
  IntlHanZen: {
    x: 0,
    y: 1.25,
    labels: [
      {
        text: "半角/",
        pos: [20, 0],
        align: ["m", "t"],
      },
      {
        text: "全角/",
        pos: [20, 11],
        align: ["m", "t"],
      },
      {
        text: "漢字",
        pos: [20, 22],
        align: ["m", "t"],
      },
    ],
    zones: ["pinky", "left", "digit"],
  },
  Digit1: {
    x: 1,
    y: 1.25,
    zones: ["pinky", "left", "digit"],
  },
  Digit2: {
    x: 2,
    y: 1.25,
    zones: ["ring", "left", "digit"],
  },
  Digit3: {
    x: 3,
    y: 1.25,
    zones: ["middle", "left", "digit"],
  },
  Digit4: {
    x: 4,
    y: 1.25,
    zones: ["leftIndex", "left", "digit"],
  },
  Digit5: {
    x: 5,
    y: 1.25,
    zones: ["leftIndex", "left", "digit"],
  },
  Digit6: {
    x: 6,
    y: 1.25,
    zones: ["rightIndex", "right", "digit"],
  },
  Digit7: {
    x: 7,
    y: 1.25,
    zones: ["rightIndex", "right", "digit"],
  },
  Digit8: {
    x: 8,
    y: 1.25,
    zones: ["middle", "right", "digit"],
  },
  Digit9: {
    x: 9,
    y: 1.25,
    zones: ["ring", "right", "digit"],
  },
  Digit0: {
    x: 10,
    y: 1.25,
    zones: ["pinky", "right", "digit"],
  },
  Minus: {
    x: 11,
    y: 1.25,
    zones: ["pinky", "right", "digit"],
  },
  Equal: {
    x: 12,
    y: 1.25,
    zones: ["pinky", "right", "digit"],
  },
  IntlYen: {
    x: 13,
    y: 1.25,
    zones: ["pinky", "right", "digit"],
  },
  Backspace: {
    x: 14,
    y: 1.25,
    labels: [
      {
        text: "Back",
        pos: [5, 5],
        align: ["s", "t"],
      },
      {
        text: "space",
        pos: [5, 18],
        align: ["s", "t"],
      },
    ],
    zones: ["pinky", "right", "digit"],
  },
  Tab: {
    x: 0,
    y: 2.25,
    w: 1.5,
    h: 1,
    labels: [
      {
        text: "Tab",
      },
    ],
    zones: ["pinky", "left", "top"],
  },
  KeyQ: {
    x: 1.5,
    y: 2.25,
    zones: ["pinky", "left", "top"],
  },
  KeyW: {
    x: 2.5,
    y: 2.25,
    zones: ["ring", "left", "top"],
  },
  KeyE: {
    x: 3.5,
    y: 2.25,
    zones: ["middle", "left", "top"],
  },
  KeyR: {
    x: 4.5,
    y: 2.25,
    zones: ["leftIndex", "left", "top"],
  },
  KeyT: {
    x: 5.5,
    y: 2.25,
    zones: ["leftIndex", "left", "top"],
  },
  KeyY: {
    x: 6.5,
    y: 2.25,
    zones: ["rightIndex", "right", "top"],
  },
  KeyU: {
    x: 7.5,
    y: 2.25,
    zones: ["rightIndex", "right", "top"],
  },
  KeyI: {
    x: 8.5,
    y: 2.25,
    zones: ["middle", "right", "top"],
  },
  KeyO: {
    x: 9.5,
    y: 2.25,
    zones: ["ring", "right", "top"],
  },
  KeyP: {
    x: 10.5,
    y: 2.25,
    zones: ["pinky", "right", "top"],
  },
  BracketLeft: {
    x: 11.5,
    y: 2.25,
    zones: ["pinky", "right", "top"],
  },
  BracketRight: {
    x: 12.5,
    y: 2.25,
    zones: ["pinky", "right", "top"],
  },
  Enter: {
    x: 13.5,
    y: 2.25,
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
    y: 3.25,
    w: 1.75,
    h: 1,
    labels: [
      {
        text: "Ctrl",
      },
    ],
    zones: ["pinky", "left", "home"],
  },
  KeyA: {
    x: 1.75,
    y: 3.25,
    zones: ["pinky", "left", "home"],
  },
  KeyS: {
    x: 2.75,
    y: 3.25,
    zones: ["ring", "left", "home"],
  },
  KeyD: {
    x: 3.75,
    y: 3.25,
    zones: ["middle", "left", "home"],
  },
  KeyF: {
    x: 4.75,
    y: 3.25,
    zones: ["leftIndex", "left", "home"],
    homing: true,
  },
  KeyG: {
    x: 5.75,
    y: 3.25,
    zones: ["leftIndex", "left", "home"],
  },
  KeyH: {
    x: 6.75,
    y: 3.25,
    zones: ["rightIndex", "right", "home"],
  },
  KeyJ: {
    x: 7.75,
    y: 3.25,
    zones: ["rightIndex", "right", "home"],
    homing: true,
  },
  KeyK: {
    x: 8.75,
    y: 3.25,
    zones: ["middle", "right", "home"],
  },
  KeyL: {
    x: 9.75,
    y: 3.25,
    zones: ["ring", "right", "home"],
  },
  Semicolon: {
    x: 10.75,
    y: 3.25,
    zones: ["pinky", "right", "home"],
  },
  Quote: {
    x: 11.75,
    y: 3.25,
    zones: ["pinky", "right", "home"],
  },
  Backslash: {
    x: 12.75,
    y: 3.25,
    zones: ["pinky", "right", "home"],
  },
  ShiftLeft: {
    x: 0,
    y: 4.25,
    w: 2,
    h: 1,
    labels: [
      {
        text: "Shift",
      },
    ],
    zones: ["pinky", "left", "bottom"],
  },
  KeyZ: {
    x: 2,
    y: 4.25,
    zones: ["pinky", "left", "bottom"],
  },
  KeyX: {
    x: 3,
    y: 4.25,
    zones: ["ring", "left", "bottom"],
  },
  KeyC: {
    x: 4,
    y: 4.25,
    zones: ["middle", "left", "bottom"],
  },
  KeyV: {
    x: 5,
    y: 4.25,
    zones: ["leftIndex", "left", "bottom"],
  },
  KeyB: {
    x: 6,
    y: 4.25,
    zones: ["leftIndex", "left", "bottom"],
  },
  KeyN: {
    x: 7,
    y: 4.25,
    zones: ["rightIndex", "right", "bottom"],
  },
  KeyM: {
    x: 8,
    y: 4.25,
    zones: ["rightIndex", "right", "bottom"],
  },
  Comma: {
    x: 9,
    y: 4.25,
    zones: ["middle", "right", "bottom"],
  },
  Period: {
    x: 10,
    y: 4.25,
    zones: ["ring", "right", "bottom"],
  },
  Slash: {
    x: 11,
    y: 4.25,
    zones: ["pinky", "right", "bottom"],
  },
  IntlRo: {
    x: 12,
    y: 4.25,
    zones: ["pinky", "right", "bottom"],
  },
  ArrowUp: {
    x: 13,
    y: 4.25,
    labels: [
      {
        text: "↑",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
  },
  ShiftRight: {
    x: 14,
    y: 4.25,
    labels: [
      {
        text: "Shift",
      },
    ],
    zones: ["pinky", "right", "bottom"],
  },
  Fn: {
    x: 0,
    y: 5.25,
    w: 1,
    h: 1,
    labels: [
      {
        text: "Fn",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
    zones: ["pinky", "left", "bottom"],
  },
  CapsLock: {
    x: 1,
    y: 5.25,
    w: 1,
    h: 1,
    labels: [
      {
        text: "Caps",
        pos: [5, 5],
        align: ["s", "t"],
      },
      {
        text: "Lock",
        pos: [5, 18],
        align: ["s", "t"],
      },
    ],
    zones: ["pinky", "left", "bottom"],
  },
  AltLeft: {
    x: 2,
    y: 5.25,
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
    x: 3,
    y: 5.25,
    w: 1,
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
    x: 4,
    y: 5.25,
    w: 1,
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
    x: 5,
    y: 5.25,
    w: 3.5,
    h: 1,
    zones: ["thumb", "right", "bottom"],
  },
  Lang1: {
    x: 8.5,
    y: 5.25,
    w: 1,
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
  IntlHiraKata: {
    x: 9.5,
    y: 5.25,
    w: 1.25,
    h: 1,
    labels: [
      {
        text: "カタカナ",
        pos: [20, 0],
        align: ["m", "t"],
      },
      {
        text: "ひらがな",
        pos: [20, 11],
        align: ["m", "t"],
      },
      {
        text: "ローマ字",
        pos: [20, 22],
        align: ["m", "t"],
      },
    ],
    zones: ["thumb", "right", "bottom"],
  },
  AltRight: {
    x: 10.75,
    y: 5.25,
    w: 1.25,
    h: 1,
    labels: [
      {
        text: "⌥",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
    zones: ["pinky", "right", "bottom"],
  },
  ArrowLeft: {
    x: 12,
    y: 5.25,
    w: 1,
    h: 1,
    labels: [
      {
        text: "←",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
  },
  ArrowDown: {
    x: 13,
    y: 5.25,
    w: 1,
    h: 1,
    labels: [
      {
        text: "↓",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
  },
  ArrowRight: {
    x: 14,
    y: 5.25,
    w: 1,
    h: 1,
    labels: [
      {
        text: "→",
        pos: [20, 20],
        align: ["m", "m"],
      },
    ],
  },
};
