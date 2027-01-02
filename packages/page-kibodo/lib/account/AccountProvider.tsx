import {
  type NamedUser,
  PageDataContext,
  usePageData,
} from "@keybr/pages-shared";
import {
  createContext,
  Fragment,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { type Account, loadRemoteSettings, whoami } from "./api.ts";

export type AccountState = {
  /** The signed-in account, or null if progress stays in this browser. */
  readonly account: Account | null;
  /** Whether the settings of the account were loaded from the server. */
  readonly synced: boolean;
  /** Called after signing in or out, reloads the user data. */
  readonly setAccount: (account: Account | null) => void;
};

const AccountContext = createContext<AccountState>({
  account: null,
  synced: false,
  setAccount: () => {},
});

export function useAccount(): AccountState {
  return useContext(AccountContext);
}

type Loaded = {
  readonly account: Account | null;
  readonly settings: unknown | null;
};

/**
 * Asks the server who the current user is, then exposes the answer to the
 * settings and result loaders through the page data, so that a signed-in user
 * syncs with the server and an anonymous one keeps everything in the browser.
 */
export function AccountProvider({
  children,
  fallback = null,
}: {
  readonly children: ReactNode;
  readonly fallback?: ReactNode;
}): ReactNode {
  const pageData = usePageData();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const account = await whoami();
      const settings = account != null ? await loadRemoteSettings() : null;
      if (!cancelled) {
        setLoaded({ account, settings });
      }
    })().catch(() => {
      if (!cancelled) {
        setLoaded({ account: null, settings: null });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [generation]);
  const setAccount = useCallback(() => {
    setLoaded(null);
    setGeneration((g) => g + 1);
  }, []);
  const value = useMemo(
    () => ({
      account: loaded?.account ?? null,
      synced: loaded?.settings != null,
      setAccount,
    }),
    [loaded, setAccount],
  );
  const accountPageData = useMemo(() => {
    if (loaded == null) {
      return null;
    }
    const { account, settings } = loaded;
    if (account == null) {
      return {
        ...pageData,
        publicUser: { id: null, name: "Anonymous", imageUrl: null },
        settings: null,
      } as const;
    }
    const publicUser: NamedUser = {
      id: account.id,
      name: account.name,
      imageUrl: null,
      premium: false,
    };
    return { ...pageData, publicUser, settings: emptyToNull(settings) };
  }, [pageData, loaded]);
  if (accountPageData == null) {
    return fallback;
  }
  return (
    <AccountContext.Provider value={value}>
      <PageDataContext.Provider value={accountPageData}>
        {/* Remount the loaders when the user changes. */}
        <Fragment key={accountPageData.publicUser.id ?? "anonymous"}>
          {children}
        </Fragment>
      </PageDataContext.Provider>
    </AccountContext.Provider>
  );
}

function emptyToNull(settings: unknown | null): unknown | null {
  if (
    settings == null ||
    typeof settings !== "object" ||
    Object.keys(settings).length === 0
  ) {
    return null;
  }
  return settings;
}
