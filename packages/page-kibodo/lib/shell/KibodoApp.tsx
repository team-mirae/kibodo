import { SettingsLoader } from "@keybr/settings-loader";
import { type ReactNode } from "react";
import { Route, Routes } from "react-router";
import { AboutPage } from "../about/AboutPage.tsx";
import { AccountProvider } from "../account/AccountProvider.tsx";
import { SignInPage } from "../account/SignInPage.tsx";
import { PracticePage } from "../practice/PracticePage.tsx";
import { ProgressPage } from "../progress/ProgressPage.tsx";
import { KibodoSettings } from "../settings/KibodoSettings.tsx";
import { SettingsPage } from "../settings/SettingsPage.tsx";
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
        </KibodoSettings>
      </SettingsLoader>
    </AccountProvider>
  );
}

function NotFound(): ReactNode {
  return (
    <div style={{ padding: "3rem" }}>
      <h1>Not found</h1>
    </div>
  );
}
