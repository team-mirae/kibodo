/** The five screens of kibodo, the single source of truth for the router, the server and the sitemap. */
export const routes = [
  { path: "/", title: "Practice", nav: true },
  { path: "/progress", title: "Progress", nav: true },
  { path: "/settings", title: "Settings", nav: true },
  { path: "/about", title: "About", nav: true },
  { path: "/sign-in", title: "Sign in", nav: false },
] as const;

export type RoutePath = (typeof routes)[number]["path"];

export function routeTitle(path: string): string | null {
  return routes.find((route) => route.path === path)?.title ?? null;
}
