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
 * keystrokes. Readings are drawn above the kanji and fill in while typing. What
 * is being typed hangs below the current word, close to where the eyes are.
 */
export function StrokeTextView({
  text,
  units,
  lang,
  focused,
  compose = null,
}: {
  readonly text: StrokeText;
  readonly units: readonly UnitState[];
  readonly lang: string;
  readonly focused: boolean;
  /** Drawn below the phrase being typed. */
  readonly compose?: ReactNode;
}): ReactNode {
  const list = phrases(text, units);
  // A space belongs to the phrase before it until it is typed.
  const current = list.findIndex((pieces) =>
    pieces.some(({ attrs }) =>
      attrs.some((v) => !(v & (Attr.Hit | Attr.Miss))),
    ),
  );
  const composeAt = isSpace(list[current]) ? current - 1 : current;
  return (
    <div
      className={classNames(
        styles.text,
        styles.strokes,
        compose != null && styles.composing,
        !focused && styles.textBlurred,
      )}
      lang={lang}
    >
      {list.map((pieces, i) =>
        isSpace(pieces) ? (
          <span key={i} className={classOf(pieces[0].attrs)}>
            {" "}
          </span>
        ) : (
          <span key={i} className={styles.phrase}>
            {pieces.map((piece, j) => (
              <Segment key={j} piece={piece} />
            ))}
            {i === composeAt && compose}
          </span>
        ),
      )}
    </div>
  );
}

function isSpace(pieces: readonly Piece[] | undefined): boolean {
  return pieces?.[0].segment.text === " ";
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
