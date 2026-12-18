import { test } from "node:test";
import { Geometry, Layout, loadKeyboard } from "@keybr/keyboard";
import { render } from "@testing-library/react";
import { deepEqual, equal, isNotNull, isNull } from "rich-assert";
import { KeyboardView } from "./KeyboardView.tsx";

test("render the HHKB JP with the next key and left shift highlighted", () => {
  const keyboard = loadKeyboard(Layout.EN_JP, Geometry.HHKB_JP);
  const r = render(
    <KeyboardView
      keyboard={keyboard}
      next={/* LATIN CAPITAL LETTER A */ 0x0041}
      noRightShift={true}
    />,
  );
  equal(r.container.querySelectorAll("[data-key]").length, 69);
  const next = [...r.container.querySelectorAll("[data-next]")].map((el) =>
    el.getAttribute("data-key"),
  );
  equal(next.sort().join(), "KeyA,ShiftLeft");
  isNotNull(r.queryByText("ち"));
  r.unmount();
});

test("render the RC1 JIS without kana", () => {
  const keyboard = loadKeyboard(Layout.EN_JP, Geometry.REALFORCE_RC1_JIS);
  const r = render(<KeyboardView keyboard={keyboard} kana={false} />);
  equal(r.container.querySelectorAll("[data-key]").length, 82);
  isNull(r.queryByText("ち"));
  r.unmount();
});

test("render the MacBook JIS with Caps Lock at the bottom left", () => {
  const keyboard = loadKeyboard(Layout.EN_JP, Geometry.MACBOOK_JIS);
  const r = render(<KeyboardView keyboard={keyboard} />);
  equal(r.container.querySelectorAll("[data-key]").length, 80);
  isNotNull(r.queryByText("ろ"));
  const caps = keyboard.getShape("CapsLock")!;
  const ctrl = keyboard.getShape("ControlLeft")!;
  const keyA = keyboard.getShape("KeyA")!;
  deepEqual([caps.x, caps.y], [0, 5]);
  deepEqual([ctrl.y, ctrl.x + ctrl.w], [keyA.y, keyA.x]);
  r.unmount();
});
