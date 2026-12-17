import { type AnyUser, type UserDetails } from "@keybr/pages-shared";

/**
 * The server keeps no user database, the backend owns accounts. Pages are
 * always rendered for an anonymous visitor, and the browser finds out who is
 * signed in with `GET /_/whoami`.
 */
export type SessionUser = {
  readonly id: number | null;
  toDetails(): UserDetails;
};

export type AuthState = {
  readonly sessionId: string;
  /** Always `null`, kept for the SSR page controller. */
  readonly user: SessionUser | null;
  readonly publicUser: AnyUser;
};
