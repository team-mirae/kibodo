import { type Keyboard, Language } from "@keybr/keyboard";
import { classNames } from "@keybr/kibodo-ui";
import { type CodePoint } from "@keybr/unicode";
import { memo, type ReactNode, useMemo } from "react";
import * as styles from "./KeyboardView.module.less";
import {
  fingerShades,
  framePadding,
  frameSize,
  keyGap,
  keyPath,
  keySize,
  type KeyState,
  keyStates,
} from "./model.ts";

/** The size of one key unit in rem, 56px on a 1440px wide window. */
const unitSize = 3.5;

export const KeyboardView = memo(function KeyboardView({
  keyboard,
  next = null,
  included = null,
  noRightShift = true,
  kana = true,
  fingerZones = false,
  marked = null,
}: {
  readonly keyboard: Keyboard;
  readonly next?: CodePoint | null;
  readonly included?: ReadonlySet<CodePoint> | null;
  readonly noRightShift?: boolean;
  /** Whether to draw kana in English lessons, where they are not typed. */
  readonly kana?: boolean;
  readonly fingerZones?: boolean;
  readonly marked?: ReadonlySet<CodePoint> | null;
}): ReactNode {
  const { language } = keyboard.layout;
  const { width, height } = frameSize(keyboard);
  const states = useMemo(
    () => keyStates(keyboard, { next, included, noRightShift, marked }),
    [keyboard, next, included, noRightShift, marked],
  );
  return (
    <svg
      className={styles.root}
      viewBox={`0 0 ${width} ${height}`}
      style={{ inlineSize: `${(width / keySize) * unitSize}rem` }}
      role="img"
      aria-label={`${keyboard.geometry.name} keyboard`}
      data-geometry={keyboard.geometry.id}
    >
      {states.map((state) => (
        <Key
          key={state.id}
          state={state}
          kana={kana || language !== Language.EN}
          lang={language.id}
          fingerZones={fingerZones}
        />
      ))}
    </svg>
  );
});

function Key({
  state,
  kana,
  lang,
  fingerZones,
}: {
  readonly state: KeyState;
  readonly kana: boolean;
  readonly lang: string;
  readonly fingerZones: boolean;
}): ReactNode {
  const { shape, label, modifier, dimmed, next, homing, finger } = state;
  const x = shape.x * keySize + framePadding;
  const y = shape.y * keySize + framePadding;
  const w = shape.w * keySize - keyGap;
  const h = (shape.shape != null ? 1 : shape.h) * keySize - keyGap;
  const fill =
    fingerZones && !next && finger != null ? fingerShades[finger] : undefined;
  return (
    <g
      className={classNames(dimmed && styles.dimmed)}
      data-key={shape.id}
      data-next={next || undefined}
    >
      <path
        className={classNames(
          styles.key,
          modifier && styles.modifier,
          next && styles.next,
        )}
        d={keyPath(shape)}
        style={fill != null ? { fill } : undefined}
      />
      {homing && (
        <rect
          className={classNames(styles.homing, next && styles.nextText)}
          x={x + 1}
          y={y + h - 3}
          width={w - 2}
          height={2}
        />
      )}
      {label && (
        <text
          className={classNames(
            modifier ? styles.modifierLabel : styles.label,
            next && styles.nextText,
          )}
          x={x + 5}
          y={y + 4.5}
          dominantBaseline="hanging"
        >
          {label}
        </text>
      )}
      {kana && state.kana != null && (
        <text
          className={classNames(styles.kana, next && styles.nextKana)}
          x={x + w - 5}
          y={y + h - 4.5}
          textAnchor="end"
          lang={lang === "en" ? "ja" : lang}
        >
          {state.kana}
        </text>
      )}
      {kana && state.shiftLegend != null && (
        <text
          className={classNames(styles.kana, next && styles.nextKana)}
          x={x + w - 5}
          y={y + 4.5}
          textAnchor="end"
          dominantBaseline="hanging"
          lang={lang}
        >
          {state.shiftLegend}
        </text>
      )}
    </g>
  );
}
