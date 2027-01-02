import { Button } from "@keybr/kibodo-ui";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { useAccount } from "../account/AccountProvider.tsx";
import * as styles from "./AnalyticsNotice.module.less";
import { useAnalytics } from "./AnalyticsProvider.tsx";
import { isNoticeSeen, storeNoticeSeen } from "./choice.ts";

/**
 * Shown at the bottom of the screen until it is answered once. Asks to opt in
 * where analytics need consent, offers to opt out elsewhere.
 */
export function AnalyticsNotice(): ReactNode {
  const { account } = useAccount();
  const { optedOut, undecided, needsConsent, setOptedOut } = useAnalytics();
  const [seen, setSeen] = useState(isNoticeSeen);
  if (needsConsent ? !undecided : seen || optedOut) {
    return null;
  }
  const close = () => {
    storeNoticeSeen();
    setSeen(true);
  };
  const choose = (optedOut: boolean) => {
    setOptedOut(optedOut);
    close();
  };
  const register = <Link to="/sign-in">register with a passkey</Link>;
  return (
    <aside className={styles.root} aria-label="Analytics notice">
      <p className={styles.text}>
        {needsConsent ? (
          <>
            Allow Vercel Analytics to collect telemetry? It stays off unless you
            do.{" "}
            {account != null ? (
              "Your account remembers the choice."
            ) : (
              <>You can {register} to persist your choice.</>
            )}
          </>
        ) : (
          <>
            Vercel Analytics may collect telemetry.{" "}
            {account != null ? (
              "Click to opt out; your account remembers it."
            ) : (
              <>
                Click to opt out, or {register} to persist your opt-out
                preference.
              </>
            )}
          </>
        )}{" "}
        <Link to="/about#analytics">What is collected</Link>
      </p>
      <div className={styles.buttons}>
        {needsConsent ? (
          // Equally prominent, so that neither is suggested.
          <>
            <Button size="small" variant="ghost" onClick={() => choose(false)}>
              Allow
            </Button>
            <Button size="small" variant="ghost" onClick={() => choose(true)}>
              Decline
            </Button>
          </>
        ) : (
          <>
            <Button size="small" onClick={() => choose(true)}>
              Opt out
            </Button>
            <Button size="small" variant="ghost" onClick={close}>
              Dismiss
            </Button>
          </>
        )}
      </div>
    </aside>
  );
}
