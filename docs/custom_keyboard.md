# Adding a keyboard

kibodo only draws keyboards that meet all of the following criteria:

- It is a JIS (Japanese layout) keyboard, capable of typing the kana input without key chords.
- The key to the immediate left of the QWERTY-equivalent position A is control.
- There is no caps lock in the home row.

Characters always come from the JIS layout (`Layout.EN_JP`, generated into
`packages/keybr-keyboard/lib/layout/ja_jp_jis.ts`). A new keyboard is only a new physical
geometry.

## Steps

1. **Geometry.** Add `packages/keybr-keyboard/lib/geometry/<name>.ts`, a `GeometryDict` that maps
   each key code (`KeyA`, `ControlLeft`, `IntlHiraKata`, ...) to its position and size in key units
   (`x`, `y`, `w`, `h`), optional `labels` and `shape` (for an L-shaped Enter), finger `zones` and
   `homing`. Start from `hhkb_jp.ts` or `realforce_rc1_jis.ts`. Measure widths from photos of the
   real board: every row must add up to the same total width, including gaps.
2. **Register it.**
   - `packages/keybr-keyboard/lib/geometry.ts`: add a `Geometry` entry and list it in
     `Geometry.ALL`.
   - `packages/keybr-keyboard/lib/load.ts`: map the entry to your dictionary.
   - `packages/keybr-keyboard/lib/layout.ts`: add it to the geometries of `Layout.EN_JP`.
3. **Offer it in kibodo.** In `packages/page-kibodo/lib/settings/props.ts`, add it to
   `geometries` and give it a name in `geometryName` and `geometryShortName`. Add a card for it in
   the Settings page's Keyboard section.
4. **Test.** The keyboard tests check that every typing key has finger, hand and row zones
   (`packages/keybr-keyboard/lib/load.test.ts`), and the renderer tests in
   `packages/page-kibodo/lib/keyboard/` cover each geometry; add yours to them. Then look at it on
   the Practice page with kana and finger zones on and off.
