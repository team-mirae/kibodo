import { type IncomingHeaders } from "@fastr/headers";
import { FavIconAssets, ScriptAssets, StylesheetAssets } from "@keybr/assets";
import { themeBootScript } from "@keybr/kibodo-ui";
import {
  LoadingProgress,
  PageDataScript,
  type PageInfo,
  Pages,
  Root,
} from "@keybr/pages-shared";
import { type ReactNode } from "react";
import { isBot } from "./bot.ts";
import { favIcons, Fonts, Metas } from "./meta.tsx";

export function Shell({
  page,
  headers,
}: {
  readonly page: PageInfo;
  readonly headers: IncomingHeaders;
}) {
  return (
    <html lang="en" dir="ltr">
      <head>
        <meta charSet="UTF-8" />
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <title>{page.title}</title>
        <Fonts />
        <StylesheetAssets entrypoint="browser" />
        <FavIconAssets links={favIcons} />
        <Metas page={page} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <PageDataScript />
        <ScriptAssets entrypoint="browser" />
      </head>
      <body>
        <Root>
          {isBot(headers) ? <Content page={page} /> : <LoadingProgress />}
        </Root>
      </body>
    </html>
  );
}

function Content({ page }: { readonly page: PageInfo }): ReactNode {
  return (
    <>
      <h1>{page.title}</h1>
      <nav>
        <ul>
          {Pages.all.map(({ path, title }) => (
            <li key={path}>
              <a href={path}>{title}</a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
