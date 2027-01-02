import { CtrlCat } from "@keybr/kibodo-ui";
import { SettingsLoader } from "@keybr/settings-loader";
import { type ReactNode } from "react";
import { Link, Route, Routes } from "react-router";
import { AboutPage } from "../about/AboutPage.tsx";
import { AccountProvider } from "../account/AccountProvider.tsx";
import { SignInPage } from "../account/SignInPage.tsx";
import { AnalyticsNotice } from "../analytics/AnalyticsNotice.tsx";
import { AnalyticsProvider } from "../analytics/AnalyticsProvider.tsx";
import { PracticePage } from "../practice/PracticePage.tsx";
import { ProgressPage } from "../progress/ProgressPage.tsx";
import { KibodoSettings } from "../settings/KibodoSettings.tsx";
import { SettingsPage } from "../settings/SettingsPage.tsx";
import * as styles from "./Layout.module.less";
import { Layout } from "./Layout.tsx";

/**
 * The whole kibodo frontend: account, settings and the five screens.
 * Expects a router and the page data context from the host.
 */
export function KibodoApp(): ReactNode {
  return (
    <AccountProvider>
      <SettingsLoader>
        <KibodoSettings>
          <AnalyticsProvider>
            <Layout>
              <Routes>
                <Route index={true} element={<PracticePage />} />
                <Route path="/progress" element={<ProgressPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/sign-in" element={<SignInPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Layout>
            <AnalyticsNotice />
          </AnalyticsProvider>
        </KibodoSettings>
      </SettingsLoader>
    </AccountProvider>
  );
}

function NotFound(): ReactNode {
  return (
    <div className={styles.notFound}>
      <CtrlCat width={200} />
      <h1 className={styles.notFoundTitle}>Not found</h1>
      <p className={styles.notFoundText}>
        Ctrl looked everywhere. This page is not on the keyboard.
      </p>
      <Link to="/" className={styles.notFoundLink}>
        Back to practice
      </Link>
    </div>
  );
}
