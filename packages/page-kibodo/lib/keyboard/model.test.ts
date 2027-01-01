import { test } from "node:test";
import { Geometry, Layout, loadKeyboard } from "@keybr/keyboard";
import { deepEqual, equal, isTrue } from "rich-assert";
import { frameSize, keysFor, keyStates, labelOf } from "./model.ts";

const hhkb = loadKeyboard(Layout.EN_JP, Geometry.HHKB_JP);
const rc1 = loadKeyboard(Layout.EN_JP, Geometry.REALFORCE_RC1_JIS);
const mac = loadKeyboard(Layout.EN_JP, Geometry.MACBOOK_JIS);

test("all three geometries load with their key counts", () => {
  equal(hhkb.shapes.size, 69);
  equal(rc1.shapes.size, 82);
  equal(mac.shapes.size, 80);
  isTrue(frameSize(rc1).width > frameSize(hhkb).width - 1);
});

test("control is left of A, there is no caps lock in the home row", () => {
  for (const keyboard of [hhkb, rc1, mac]) {
    const a = keyboard.getShape("KeyA")!;
    const left = [...keyboard.shapes.values()].find(
      (shape) => shape.y === a.y && shape.x < a.x,
    )!;
    equal(left.id, "ControlLeft");
    for (const shape of keyboard.shapes.values()) {
      if (shape.y === a.y) {
        isTrue(shape.id !== "CapsLock");
      }
    }
  }
});

test("lowercase letters are typed without shift", () => {
  deepEqual(keysFor(hhkb, 0x0061, true), ["KeyA"]);
  deepEqual(keysFor(rc1, 0x0061, true), ["KeyA"]);
  deepEqual(keysFor(mac, 0x0061, true), ["KeyA"]);
});

test("never use right shift: left shift even for left-hand keys", () => {
  deepEqual(keysFor(hhkb, /* LATIN CAPITAL LETTER A */ 0x0041, true), [
    "KeyA",
    "ShiftLeft",
  ]);
  deepEqual(keysFor(hhkb, /* LATIN CAPITAL LETTER J */ 0x004a, true), [
    "KeyJ",
    "ShiftLeft",
  ]);
  deepEqual(keysFor(rc1, /* EXCLAMATION MARK */ 0x0021, true), [
    "Digit1",
    "ShiftLeft",
  ]);
});

test("with right shift allowed, the opposite hand's shift", () => {
  deepEqual(keysFor(hhkb, /* LATIN CAPITAL LETTER A */ 0x0041, false), [
    "KeyA",
    "ShiftRight",
  ]);
  deepEqual(keysFor(hhkb, /* LATIN CAPITAL LETTER J */ 0x004a, false), [
    "KeyJ",
    "ShiftLeft",
  ]);
});

test("key states: labels, kana, highlight, dimming, homing", () => {
  for (const keyboard of [hhkb, rc1, mac]) {
    const states = keyStates(keyboard, {
      next: /* LATIN CAPITAL LETTER S */ 0x0053,
      included: new Set([0x0065, 0x006e]),
      noRightShift: true,
    });
    const byId = new Map(states.map((state) => [state.id, state]));
    equal(byId.get("KeyA")!.label, "A");
    equal(byId.get("KeyA")!.kana, "ち");
    isTrue(byId.get("KeyS")!.next);
    isTrue(byId.get("ShiftLeft")!.next);
    equal(byId.get("ShiftRight")!.next, false);
    isTrue(byId.get("KeyA")!.dimmed);
    equal(byId.get("KeyE")!.dimmed, false);
    equal(byId.get("ControlLeft")!.dimmed, false);
    isTrue(byId.get("ControlLeft")!.modifier);
    isTrue(byId.get("KeyF")!.homing);
    isTrue(byId.get("KeyJ")!.homing);
    deepEqual(
      states
        .filter((state) => state.next)
        .map((state) => state.id)
        .sort(),
      ["KeyS", "ShiftLeft"],
    );
  }
});

test("marked letters are highlighted without shift", () => {
  const states = keyStates(hhkb, { marked: new Set([0x0073, 0x0065]) });
  deepEqual(
    states
      .filter((state) => state.next)
      .map((state) => state.id)
      .sort(),
    ["KeyE", "KeyS"],
  );
});

test("narrow keys use short labels", () => {
  for (const geometry of [
    Geometry.HHKB_JP,
    Geometry.REALFORCE_RC1_JIS,
    Geometry.MACBOOK_JIS,
  ]) {
    const keyboard = loadKeyboard(Layout.EN_JP, geometry);
    for (const id of ["Backspace", "IntlHanZen", "IntlHiraKata"]) {
      const shape = keyboard.getShape(id);
      if (shape != null && shape.w < 1.5) {
        isTrue(labelOf(shape).length <= 4, `${geometry.id} ${id}`);
      }
    }
  }
});

test("every JIS kana is drawn, including ー, ゜ and ろ", () => {
  for (const keyboard of [hhkb, rc1, mac]) {
    const byId = new Map(
      keyStates(keyboard, {}).map((state) => [state.shape.id, state]),
    );
    equal(byId.get("IntlYen")!.kana, "ー");
    equal(byId.get("BracketLeft")!.kana, "゛");
    equal(byId.get("BracketRight")!.kana, "゜");
    equal(byId.get("IntlRo")!.kana, "ろ");
    const drawn = [...byId.values()].filter((state) => state.kana != null);
    equal(drawn.length, 48);
  }
});

const legends = (layout: Layout) =>
  new Map(
    keyStates(loadKeyboard(layout, Geometry.HHKB_JP), {}).map((state) => [
      state.id,
      state,
    ]),
  );

test("Latin legends stay in every language", () => {
  const english = legends(Layout.EN_JP);
  for (const layout of [
    Layout.JA_KANA,
    Layout.JA_ROMAJI,
    Layout.KO_2SET,
    Layout.KO_3SET_390,
    Layout.KO_3SET_FINAL,
    Layout.KO_3SET_NOSHIFT,
  ]) {
    for (const [id, { label, modifier }] of legends(layout)) {
      equal(label, english.get(id)!.label);
      equal(modifier, english.get(id)!.modifier);
    }
  }
});

test("romaji hides the kana, except for ー on the hyphen key", () => {
  deepEqual(
    [...legends(Layout.JA_ROMAJI).values()]
      .filter(({ kana }) => kana != null)
      .map(({ id, kana }) => [id, kana]),
    [["Minus", "ー"]],
  );
  equal(legends(Layout.JA_KANA).get("Minus")!.kana, "ほ");
  equal(legends(Layout.JA_KANA).get("IntlYen")!.kana, "ー");
});

test("korean legends replace the kana", () => {
  const get = (layout: Layout, id: string) => {
    const { kana, shiftLegend } = legends(layout).get(id)!;
    return [kana, shiftLegend];
  };
  deepEqual(get(Layout.KO_2SET, "KeyQ"), ["ㅂ", "ㅃ"]);
  deepEqual(get(Layout.KO_2SET, "KeyA"), ["ㅁ", null]);
  deepEqual(get(Layout.KO_2SET, "IntlYen"), [null, null]);
  deepEqual(get(Layout.KO_3SET_390, "KeyS"), ["ㄴ", "ㄶ"]);
  deepEqual(get(Layout.KO_3SET_FINAL, "Digit1"), ["ㅎ", "ㄲ"]);
  deepEqual(get(Layout.KO_3SET_NOSHIFT, "Backslash"), ["ㅋ", null]);
  for (const layout of [Layout.KO_3SET_NOSHIFT]) {
    for (const { shiftLegend } of legends(layout).values()) {
      equal(shiftLegend, null);
    }
  }
});

test("dims and marks kana and hangul keys", () => {
  const keyboard = loadKeyboard(Layout.JA_KANA, Geometry.HHKB_JP);
  const ya = "ゃ".codePointAt(0)!;
  const byId = new Map(
    keyStates(keyboard, {
      next: ya,
      included: new Set([ya]),
    }).map((state) => [state.id, state]),
  );
  isTrue(byId.get("Digit7")!.next);
  isTrue(byId.get("ShiftLeft")!.next);
  equal(byId.get("Digit7")!.dimmed, false);
  isTrue(byId.get("KeyA")!.dimmed);
  equal(byId.get("ControlLeft")!.dimmed, false);
});
