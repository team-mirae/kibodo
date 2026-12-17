import { classNames } from "@keybr/kibodo-ui";
import { Attr, type Char, type LineList } from "@keybr/textinput";
import { memo, type ReactNode } from "react";
import * as styles from "./Practice.module.less";

/** The lesson text: typed in ink, misses in red, the rest in grey. */
export const TextView = memo(function TextView({
  lines,
  focused,
}: {
  readonly lines: LineList;
  readonly focused: boolean;
}): ReactNode {
  return (
    <div className={classNames(styles.text, !focused && styles.textBlurred)}>
      {lines.lines.map((line, i) => (
        <div key={i} className={styles.line}>
          {spans(line.chars)}
        </div>
      ))}
    </div>
  );
});

function classOf({ attrs }: Char): string {
  if (attrs & Attr.Cursor) {
    return styles.cursor;
  }
  if (attrs & Attr.Miss || attrs & Attr.Garbage) {
    return styles.miss;
  }
  if (attrs & Attr.Hit) {
    return styles.hit;
  }
  return styles.pending;
}

/** Groups runs of equally styled characters into spans. */
function spans(chars: readonly Char[]): ReactNode[] {
  const out: ReactNode[] = [];
  let text = "";
  let cls: string | null = null;
  const flush = () => {
    if (cls != null && text !== "") {
      out.push(
        <span key={out.length} className={cls}>
          {text}
        </span>,
      );
    }
    text = "";
  };
  for (const char of chars) {
    const next = classOf(char);
    if (next !== cls || next === styles.cursor) {
      flush();
      cls = next;
    }
    text += String.fromCodePoint(char.codePoint);
  }
  flush();
  return out;
}
