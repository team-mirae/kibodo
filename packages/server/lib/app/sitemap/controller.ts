import { controller, http } from "@fastr/controller";
import { Context } from "@fastr/core";
import { inject, injectable } from "@fastr/invert";
import { Pages } from "@keybr/pages-shared";
import { js2xml } from "xml-js";

@injectable()
@controller()
export class Controller {
  readonly #body: string;

  constructor(@inject("canonicalUrl") canonicalUrl: string) {
    this.#body = generateSitemapXml(canonicalUrl);
  }

  @http.GET("/sitemap.xml")
  async sitemap(ctx: Context) {
    ctx.response.body = this.#body;
    ctx.response.type = "application/xml";
  }
}

/** Lists the five kibodo pages. */
export function generateSitemapXml(canonicalUrl: string): string {
  const url = Pages.all.map(({ path }) => ({
    loc: { _text: String(new URL(path, canonicalUrl)) },
  }));
  return js2xml(
    {
      _declaration: { _attributes: { version: "1.0", encoding: "utf-8" } },
      urlset: {
        _attributes: { xmlns: "http://www.sitemaps.org/schemas/sitemap/0.9" },
        url,
      },
    },
    { compact: true, spaces: 2 },
  );
}
