import { useSettings } from "@keybr/settings";
import { Analytics } from "@vercel/analytics/react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router";
import { useAccount } from "../account/AccountProvider.tsx";
import {
  analyticsProp,
  hasChoice,
  isBrowserOptedOut,
  storeBrowserChoice,
} from "./choice.ts";

export type AnalyticsState = {
  readonly optedOut: boolean;
  readonly setOptedOut: (optedOut: boolean) => void;
};

const AnalyticsContext = createContext<AnalyticsState>({
  optedOut: false,
  setOptedOut: () => {},
});

export function useAnalytics(): AnalyticsState {
  return useContext(AnalyticsContext);
}

// Vercel's script cannot be unloaded, it asks this before every request.
let blocked = false;

function setBlocked(value: boolean): void {
  blocked = value;
}

/** Passed to Vercel Analytics, which sends nothing if this returns null. */
export function beforeSend<T>(event: T): T | null {
  return blocked ? null : event;
}

/**
 * Runs Vercel Analytics unless the user opted out, in the account or in this
 * browser. Opted-out page visits only add one to a number in the backend.
 */
export function AnalyticsProvider({
  children,
}: {
  readonly children?: ReactNode;
}): ReactNode {
  const { settings, updateSettings } = useSettings();
  const { account, synced } = useAccount();
  const { pathname } = useLocation();
  const accountOptedOut = !settings.get(analyticsProp);
  // Mounted again when the account changes.
  const [browserOptedOut, setBrowserOptedOut] = useState(
    () => isBrowserOptedOut() || accountOptedOut,
  );
  const optedOut = browserOptedOut || accountOptedOut;

  // Before the effects of <Analytics>, which start sending.
  useLayoutEffect(() => {
    setBlocked(optedOut);
  }, [optedOut]);

  // Remember the opt-out of the account in this browser, for signing out.
  useEffect(() => {
    if (accountOptedOut) {
      storeBrowserChoice(true);
    }
  }, [accountOptedOut]);

  // Save the opt-out of this browser to an account without a choice. Not
  // if its settings failed to load, as this would overwrite them.
  const save =
    account != null && synced && browserOptedOut && !hasChoice(settings);
  useEffect(() => {
    if (save) {
      updateSettings(settings.set(analyticsProp, false));
    }
  }, [save, settings, updateSettings]);

  // The page on which the user opted out was already counted by Vercel.
  const counted = useRef<string | null>(null);
  useEffect(() => {
    if (counted.current !== pathname) {
      counted.current = pathname;
      if (optedOut) {
        countVisit();
      }
    }
  }, [pathname, optedOut]);

  const setOptedOut = useCallback(
    (value: boolean) => {
      setBlocked(value);
      storeBrowserChoice(value);
      setBrowserOptedOut(value);
      updateSettings(settings.set(analyticsProp, !value));
    },
    [settings, updateSettings],
  );
  const value = useMemo(
    () => ({ optedOut, setOptedOut }),
    [optedOut, setOptedOut],
  );
  return (
    <AnalyticsContext.Provider value={value}>
      {children}
      {process.env.NODE_ENV === "production" && !optedOut && (
        <Analytics beforeSend={beforeSend} />
      )}
    </AnalyticsContext.Provider>
  );
}

/** Adds one to the number of visits. Sends no page, referrer or cookie. */
function countVisit(): void {
  fetch("/_/visit", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  }).catch(() => {});
}
