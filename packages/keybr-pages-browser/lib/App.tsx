import { ErrorHandler } from "@keybr/debug";
import { KibodoApp } from "@keybr/page-kibodo";
import { getPageData, PageDataContext, Root } from "@keybr/pages-shared";
import { querySelector } from "@keybr/widget";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { IntlLoader } from "./loader/IntlLoader.tsx";

export function main() {
  createRoot(querySelector(Root.selector)).render(<App />);
}

export function App() {
  return (
    <PageDataContext.Provider value={getPageData()}>
      <ErrorHandler>
        <IntlLoader>
          <BrowserRouter>
            <KibodoApp />
          </BrowserRouter>
        </IntlLoader>
      </ErrorHandler>
    </PageDataContext.Provider>
  );
}
