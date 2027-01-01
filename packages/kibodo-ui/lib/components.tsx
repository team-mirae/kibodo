import {
  type ButtonHTMLAttributes,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router";
import { CtrlAMark } from "./brand.tsx";
import * as styles from "./ui.module.less";

export function classNames(
  ...names: readonly (string | false | null | undefined)[]
): string {
  return names.filter(Boolean).join(" ");
}

export type NavItem = {
  readonly label: string;
  readonly href: string;
};

export function App({ children }: { readonly children?: ReactNode }) {
  return <div className={styles.app}>{children}</div>;
}

export function TopBar({
  items,
  active,
  status,
  account,
  end,
}: {
  readonly items: readonly NavItem[];
  readonly active: string | null;
  readonly status?: ReactNode;
  readonly account?: ReactNode;
  /** At the far right. */
  readonly end?: ReactNode;
}): ReactNode {
  return (
    <header className={styles.top}>
      <Link to="/" className={styles.mark}>
        <CtrlAMark size={18} title={null} />
        kibodo
      </Link>
      <nav className={styles.nav}>
        {items.map(({ label, href }) => (
          <Link
            key={href}
            to={href}
            className={classNames(href === active && styles.navActive)}
            aria-current={href === active ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className={styles.spacer} />
      {status != null && <span className={styles.status}>{status}</span>}
      {account}
      {end}
    </header>
  );
}

export function Label({
  children,
  className,
}: {
  readonly children?: ReactNode;
  readonly className?: string;
}): ReactNode {
  return <div className={classNames(styles.label, className)}>{children}</div>;
}

export function Mono({ children }: { readonly children?: ReactNode }) {
  return <span className={styles.mono}>{children}</span>;
}

export function Card({
  label,
  selected = false,
  className,
  children,
}: {
  readonly label?: ReactNode;
  readonly selected?: boolean;
  readonly className?: string;
  readonly children?: ReactNode;
}): ReactNode {
  return (
    <div
      className={classNames(
        styles.card,
        selected && styles.cardSelected,
        className,
      )}
    >
      {label != null && <Label>{label}</Label>}
      {children}
    </div>
  );
}

export function Button({
  variant = "primary",
  size = "normal",
  className,
  ...props
}: {
  readonly variant?: "primary" | "ghost";
  readonly size?: "small" | "normal" | "large";
} & ButtonHTMLAttributes<HTMLButtonElement>): ReactNode {
  return (
    <button
      type="button"
      {...props}
      className={classNames(
        styles.button,
        variant === "ghost" && styles.ghost,
        size === "small" && styles.small,
        size === "large" && styles.large,
        className,
      )}
    />
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly label: string;
}): ReactNode {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={classNames(styles.toggle, checked && styles.toggleOn)}
      onClick={() => {
        onChange(!checked);
      }}
    >
      <i />
    </button>
  );
}

export type SegmentOption<T> = {
  readonly value: T;
  readonly label: string;
  /** An optional keyboard shortcut hint shown under the option. */
  readonly hint?: string | null;
  /** The accessible name, if the label does not say it. */
  readonly name?: string;
};

/**
 * A segmented control with a pill that slides to the selected option.
 */
export function Segmented<T>({
  options,
  value,
  onChange,
  label,
  compact = false,
  showHints = false,
}: {
  readonly options: readonly SegmentOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly label: string;
  readonly compact?: boolean;
  readonly showHints?: boolean;
}): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(
    null,
  );
  const index = options.findIndex((option) => option.value === value);
  useLayoutEffect(() => {
    const root = ref.current;
    const button = root?.children.item(index + 1) as HTMLElement | null;
    if (button != null) {
      setPill({ left: button.offsetLeft, width: button.offsetWidth });
    } else {
      setPill(null);
    }
  }, [index, options]);
  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      className={classNames(styles.segmented, compact && styles.compact)}
    >
      <span
        className={styles.segmentedPill}
        style={
          pill != null
            ? {
                insetInlineStart: `${pill.left}px`,
                inlineSize: `${pill.width}px`,
              }
            : { display: "none" }
        }
      />
      {options.map((option, i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={i === index}
          aria-label={option.name}
          title={option.name}
          className={classNames(
            styles.segment,
            i === index && styles.segmentActive,
          )}
          onClick={() => {
            onChange(option.value);
          }}
        >
          {option.label}
          {showHints && option.hint && (
            <span className={styles.hint}>{option.hint}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Kbd({ children }: { readonly children?: ReactNode }) {
  return <span className={styles.kbd}>{children}</span>;
}

export function Stat({
  label,
  value,
  unit,
}: {
  readonly label: ReactNode;
  readonly value: ReactNode;
  readonly unit?: ReactNode;
}): ReactNode {
  return (
    <div className={styles.stat}>
      <Label>{label}</Label>
      <div className={styles.statValue}>
        {value}
        {unit != null && <span className={styles.statUnit}>{unit}</span>}
      </div>
    </div>
  );
}

export function SettingRow({
  title,
  description,
  children,
}: {
  readonly title: ReactNode;
  readonly description?: ReactNode;
  readonly children?: ReactNode;
}): ReactNode {
  return (
    <div className={styles.row}>
      <div className={styles.rowText}>
        <div className={styles.rowTitle}>{title}</div>
        {description != null && (
          <div className={styles.rowDescription}>{description}</div>
        )}
      </div>
      {children}
    </div>
  );
}
