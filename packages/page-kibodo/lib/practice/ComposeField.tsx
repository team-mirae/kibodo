import { Layout } from "@keybr/keyboard";
import {
  isStrokeText,
  type StrokeSegment,
  type TextInput,
} from "@keybr/textinput";
import { composeHangul, composePhrase, hangulLabel } from "@kibodo/cjk";
import { type ReactNode } from "react";
import * as styles from "./Practice.module.less";

/** Kana are typed whole, so only these layouts have something to compose. */
export function hasComposeField(layout: Layout): boolean {
  return layout.id.startsWith("ko-") || layout === Layout.JA_ROMAJI;
}

/**
 * Shows the word being typed as it forms, letter by letter, as an input method
 * would: ㅇ, 아, 안, 안ㄴ, 안녀, 안녕. A wrong key is added in red.
 */
export function ComposeField({
  layout,
  textInput,
}: {
  readonly layout: Layout;
  readonly textInput: TextInput;
}): ReactNode {
  const phrases = String.fromCodePoint(
    ...textInput.steps.map(({ codePoint }) => codePoint),
  ).split(" ");
  const typed = phrases.at(-1)!;
  const { text, wrong } = textInput;
  return (
    <span
      className={styles.compose}
      lang={layout.language.id}
      data-compose={true}
      aria-hidden={true}
    >
      {layout === Layout.JA_ROMAJI && isStrokeText(text)
        ? composePhrase(typed, phraseAt(text.segments, phrases.length - 1))
        : composeHangul(typed)}
      {wrong != null && (
        <span className={styles.composeWrong}>
          {hangulLabel(wrong) ?? String.fromCodePoint(wrong)}
        </span>
      )}
      <i className={styles.composeCaret} />
    </span>
  );
}

/** The segments of the phrase after the given number of spaces. */
function phraseAt(
  segments: readonly StrokeSegment[],
  index: number,
): StrokeSegment[] {
  let spaces = 0;
  return segments.filter(({ text }) => {
    if (text === " ") {
      spaces += 1;
      return false;
    }
    return spaces === index;
  });
}
