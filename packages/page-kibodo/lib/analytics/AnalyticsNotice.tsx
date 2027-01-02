import { Button } from "@keybr/kibodo-ui";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { useAccount } from "../account/AccountProvider.tsx";
import * as styles from "./AnalyticsNotice.module.less";
import { useAnalytics } from "./AnalyticsProvider.tsx";
import { isNoticeSeen, storeNoticeSeen } from "./choice.ts";

/** Shown at the bottom of the screen until it is answered once. */
export function AnalyticsNotice(): ReactNode {
  const { account } = useAccount();
  const { optedOut, setOptedOut } = useAnalytics();
  const [open, setOpen] = useState(() => !isNoticeSeen() && !optedOut);
  if (!open) {
    return null;
  }
  const close = () => {
    storeNoticeSeen();
    setOpen(false);
  };
  return (
    <aside className={styles.root} aria-label="Analytics notice">
      <p className={styles.text}>
        Vercel Analytics may collect telemetry.{" "}
        {account != null ? (
          "Click to opt out; your account remembers it."
        ) : (
          <>
            Click to opt out, or{" "}
            <Link to="/sign-in">register with a passkey</Link> to persist your
            opt-out preference.
          </>
        )}{" "}
        <Link to="/about#analytics">What is collected</Link>
      </p>
      <div className={styles.buttons}>
        <Button
          size="small"
          onClick={() => {
            setOptedOut(true);
            close();
          }}
        >
          Opt out
        </Button>
        <Button size="small" variant="ghost" onClick={close}>
          Dismiss
        </Button>
      </div>
    </aside>
  );
}
