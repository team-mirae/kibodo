export type Meta = {
  readonly name?: string;
  readonly property?: string;
  readonly content: string;
};

export type PageInfo = {
  readonly path: string;
  readonly title: string;
  readonly meta: readonly Meta[];
};

/** The five kibodo screens. English only, no locale-prefixed paths. */
export namespace Pages {
  const description =
    "Touch typing for HHKB JIS purists. kibodo builds each lesson from your slowest keys, drawn on the keyboard you actually own.";

  const meta: readonly Meta[] = [
    { name: "description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "kibodo" },
    { property: "og:title", content: "kibodo" },
    { property: "og:description", content: description },
  ];

  export const practice: PageInfo = {
    path: "/",
    title: "kibodo",
    meta,
  };

  export const progress: PageInfo = {
    path: "/progress",
    title: "Progress · kibodo",
    meta,
  };

  export const settings: PageInfo = {
    path: "/settings",
    title: "Settings · kibodo",
    meta,
  };

  export const signIn: PageInfo = {
    path: "/sign-in",
    title: "Sign in · kibodo",
    meta,
  };

  export const about: PageInfo = {
    path: "/about",
    title: "About · kibodo",
    meta,
  };

  /** Rendered with status 404 for any unknown path; the app shows Ctrl the cat. */
  export const notFound: PageInfo = {
    path: "/404",
    title: "Not found · kibodo",
    meta,
  };

  export const all: readonly PageInfo[] = [
    practice,
    progress,
    settings,
    signIn,
    about,
  ];
}
