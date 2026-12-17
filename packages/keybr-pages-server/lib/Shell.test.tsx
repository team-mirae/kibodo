import { test } from "node:test";
import { type IncomingHeaders } from "@fastr/headers";
import { Manifest, ManifestContext } from "@keybr/assets";
import { PageDataContext, Pages } from "@keybr/pages-shared";
import { load } from "cheerio";
import { renderToStaticMarkup } from "react-dom/server";
import { equal, isFalse, isTrue, like } from "rich-assert";
import { Shell } from "./Shell.tsx";

function render(userAgent: string) {
  return renderToStaticMarkup(
    <ManifestContext.Provider value={Manifest.fake}>
      <PageDataContext.Provider
        value={{
          base: "https://kibodo.example/",
          locale: "en",
          user: null,
          publicUser: { id: null, name: "name", imageUrl: null },
          settings: null,
        }}
      >
        <Shell page={Pages.practice} headers={fakeHeaders(userAgent)} />
      </PageDataContext.Provider>
    </ManifestContext.Provider>,
  );
}

test("render", () => {
  const html = render("Mozilla/5.0");
  const $ = load(html);
  like($("html").attr(), { lang: "en", dir: "ltr" });
  equal($("title").text(), "kibodo");
  isTrue(html.includes("fonts.googleapis.com"));
  isTrue(html.includes("Space+Grotesk"));
  // No ads, analytics or alternate-language links.
  isFalse(html.includes("googletagmanager"));
  isFalse(html.includes("cloudflare"));
  isFalse(html.includes("hreflang"));
  equal($("nav").length, 0);
});

test("render for bots", () => {
  const html = render("Googlebot/2.1");
  const $ = load(html);
  equal(
    $("nav a")
      .map((_, el) => $(el).attr("href"))
      .get()
      .join(),
    "/,/progress,/settings,/sign-in,/about",
  );
});

function fakeHeaders(userAgent: string): IncomingHeaders {
  return {
    get(name: string): string | null {
      return name.toLowerCase().replace("-", "") === "useragent"
        ? userAgent
        : null;
    },
  } as IncomingHeaders;
}
