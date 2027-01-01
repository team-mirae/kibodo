import { type FavIconLink } from "@keybr/assets";
import { type PageInfo } from "@keybr/pages-shared";
import { type ReactNode } from "react";

export function Metas({ page }: { readonly page: PageInfo }): ReactNode {
  return page.meta.map(({ name, property, content }, index) => (
    <meta key={index} name={name} property={property} content={content} />
  ));
}

/** Space Grotesk for the interface, Space Mono for numbers, Noto Sans JP and KR for kana and hangul. */
export const fontsUrl =
  "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=Space+Mono:wght@400;700&family=Noto+Sans+JP:wght@400;500&family=Noto+Sans+KR:wght@400;500&display=swap";

export function Fonts(): ReactNode {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href={fontsUrl} />
    </>
  );
}

export const favIcons: readonly FavIconLink[] = [
  {
    href: "/assets/favicon.svg",
    rel: "icon",
    type: "image/svg+xml",
    sizes: "any",
  },
  {
    href: "/assets/favicon-16x16.png",
    rel: "icon",
    type: "image/png",
    sizes: "16x16",
  },
  {
    href: "/assets/favicon-32x32.png",
    rel: "icon",
    type: "image/png",
    sizes: "32x32",
  },
  {
    href: "/assets/favicon-96x96.png",
    rel: "icon",
    type: "image/png",
    sizes: "96x96",
  },
  {
    href: "/assets/apple-touch-icon.png",
    rel: "apple-touch-icon",
    sizes: "180x180",
  },
];
