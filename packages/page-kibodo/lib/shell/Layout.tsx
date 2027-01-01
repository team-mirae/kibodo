import { keyboardProps } from "@keybr/keyboard";
import { App, Segmented, TopBar } from "@keybr/kibodo-ui";
import { uiProps } from "@keybr/result";
import { useSettings } from "@keybr/settings";
import { type ReactNode, useEffect } from "react";
import { Link, useLocation } from "react-router";
import { useAccount } from "../account/AccountProvider.tsx";
import { geometryShortName, languages } from "../settings/props.ts";
import * as styles from "./Layout.module.less";
import { routes, routeTitle } from "./routes.ts";

const navItems = routes
  .filter((route) => route.nav)
  .map(({ path, title }) => ({ href: path, label: title }));

export function Layout({
  children,
}: {
  readonly children: ReactNode;
}): ReactNode {
  const { pathname } = useLocation();
  const { settings, updateSettings } = useSettings();
  const { account } = useAccount();
  const title = routeTitle(pathname);
  useEffect(() => {
    document.title =
      title != null && pathname !== "/" ? `${title} · kibodo` : "kibodo";
  }, [title, pathname]);
  const status = `${geometryShortName(settings.get(keyboardProps.geometry))} · ${settings
    .get(uiProps.speedUnit)
    .id.toUpperCase()}`;
  return (
    <App>
      <TopBar
        items={navItems}
        active={
          navItems.some(({ href }) => href === pathname) ? pathname : null
        }
        status={status}
        account={
          account != null ? (
            <Link to="/settings#account" className={styles.account}>
              {account.name}
            </Link>
          ) : (
            <Link to="/sign-in" className={styles.signIn}>
              Sign in with passkey
            </Link>
          )
        }
        end={
          <Segmented
            label="Practice language"
            value={settings.get(keyboardProps.language)}
            onChange={(language) => {
              updateSettings(settings.set(keyboardProps.language, language));
            }}
            options={languages.map(({ language, label, name }) => ({
              value: language,
              label,
              name,
            }))}
          />
        }
      />
      <main className={styles.main}>{children}</main>
    </App>
  );
}
