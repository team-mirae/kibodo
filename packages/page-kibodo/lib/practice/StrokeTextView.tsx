import { classNames } from "@keybr/kibodo-ui";
import {
  Attr,
  readingOf,
  type StrokeSegment,
  type StrokeText,
  type UnitState,
} from "@keybr/textinput";
import { type ReactNode } from "react";
import * as styles from "./Practice.module.less";

type Piece = {
  readonly segment: StrokeSegment;
  /** The state of each character of the reading. */
  readonly attrs: readonly number[];
};

/**
 * The lesson text of Japanese and Korean, where a character takes several
 * keystrokes. Readings are drawn above the kanji and fill in while typing.
 */
export function StrokeTextView({
  text,
  units,
  lang,
  focused,
}: {
  readonly text: StrokeText;
  readonly units: readonly UnitState[];
  readonly lang: string;
  readonly focused: boolean;
}): ReactNode {
  return (
    <div
      className={classNames(
        styles.text,
        styles.strokes,
        !focused && styles.textBlurred,
      )}
      lang={lang}
    >
      {phrases(text, units).map((pieces, i) =>
        pieces[0].segment.text === " " ? (
          <span key={i} className={classOf(pieces[0].attrs)}>
            {" "}
          </span>
        ) : (
          <span key={i} className={styles.phrase}>
            {pieces.map((piece, j) => (
              <Segment key={j} piece={piece} />
            ))}
          </span>
        ),
      )}
    </div>
  );
}

function Segment({ piece }: { readonly piece: Piece }): ReactNode {
  const { segment, attrs } = piece;
  if (segment.ruby == null) {
    return [...segment.text].map((char, i) => (
      <span key={i} className={classOf([attrs[i]])}>
        {char}
      </span>
    ));
  }
  return (
    <ruby className={classOf(attrs)}>
      {segment.text}
      <rt>
        {[...segment.ruby].map((char, i) => (
          <span
            key={i}
            className={
              attrs[i] & Attr.Cursor
                ? styles.readingCursor
                : classOf([attrs[i]])
            }
          >
            {char}
          </span>
        ))}
      </rt>
    </ruby>
  );
}

/** Combines the state of several characters: the cursor wins, then a miss. */
function classOf(attrs: readonly number[]): string {
  if (attrs.some((v) => v & Attr.Cursor)) {
    return styles.cursor;
  }
  if (attrs.some((v) => v & Attr.Miss)) {
    return styles.miss;
  }
  return attrs.every((v) => v & Attr.Hit) ? styles.hit : styles.pending;
}

/** Splits the text at its spaces, and assigns unit states to characters. */
function phrases(text: StrokeText, units: readonly UnitState[]): Piece[][] {
  const attrs = units.flatMap(({ size, attrs }) =>
    new Array<number>(size).fill(attrs),
  );
  const list: Piece[][] = [];
  let start = 0;
  let last = true;
  for (const segment of text.segments) {
    const { length } = [...readingOf(segment)];
    const piece = { segment, attrs: attrs.slice(start, start + length) };
    const space = segment.text === " ";
    if (space || last) {
      list.push([piece]);
    } else {
      list.at(-1)!.push(piece);
    }
    last = space;
    start += length;
  }
  return list;
}
