import { type ReactNode } from "react";

/**
 * The kibodo mark: Control, in red, right where it belongs, left of A.
 * Colors follow the theme tokens.
 */
export function CtrlAMark({
  size = 24,
  title = "kibodo",
}: {
  readonly size?: number;
  readonly title?: string | null;
}): ReactNode {
  return (
    <svg
      viewBox="0 0 32 24"
      width={(size * 32) / 24}
      height={size}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title ?? undefined}
    >
      <rect x="0" y="2" width="18" height="20" fill="var(--accent)" />
      <rect
        x="21"
        y="3"
        width="10"
        height="18"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2"
      />
    </svg>
  );
}

/** The full Ctrl | A key pair with legends, for larger places. */
export function CtrlAKeys({ width = 220 }: { readonly width?: number }) {
  return (
    <svg
      viewBox="0 0 220 110"
      width={width}
      height={(width * 110) / 220}
      role="img"
      aria-label="Control left of A"
    >
      <rect x="4" y="14" width="120" height="82" fill="var(--accent)" />
      <text
        x="18"
        y="46"
        fontFamily="Space Grotesk, sans-serif"
        fontWeight="700"
        fontSize="26"
        fill="var(--paper)"
      >
        ctrl
      </text>
      <rect
        x="132"
        y="14"
        width="82"
        height="82"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="4"
      />
      <text
        x="148"
        y="58"
        fontFamily="Space Grotesk, sans-serif"
        fontWeight="700"
        fontSize="34"
        fill="var(--ink)"
      >
        A
      </text>
      <text
        x="196"
        y="88"
        fontFamily="Noto Sans JP, sans-serif"
        fontWeight="500"
        fontSize="16"
        fill="var(--ink)"
        textAnchor="end"
      >
        ち
      </text>
    </svg>
  );
}

/**
 * Ctrl, the mascot: a blocky cat who has claimed the Control key and will
 * not give it back to caps lock.
 */
export function CtrlCat({
  width = 170,
  title = "Ctrl the cat",
}: {
  readonly width?: number;
  readonly title?: string | null;
}): ReactNode {
  return (
    <svg
      viewBox="0 0 170 140"
      width={width}
      height={(width * 140) / 170}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title ?? undefined}
    >
      <rect x="10" y="96" width="150" height="34" fill="var(--accent)" />
      <text
        x="22"
        y="120"
        fontFamily="Space Grotesk, sans-serif"
        fontWeight="700"
        fontSize="18"
        fill="var(--paper)"
      >
        ctrl
      </text>
      <path
        d="M60 96 V52 L70 36 L80 50 H104 L114 36 L124 52 V96 Z"
        fill="var(--ink)"
      />
      <rect x="76" y="62" width="7" height="7" fill="var(--paper)" />
      <rect x="101" y="62" width="7" height="7" fill="var(--paper)" />
      <rect x="88" y="76" width="8" height="4" fill="var(--accent)" />
      <path
        d="M124 90 H146 V66"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="7"
      />
    </svg>
  );
}
