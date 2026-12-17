import { randomBytes } from "node:crypto";
import { type Context, type Middleware, type Next } from "@fastr/core";
import { type AuthState } from "./types.ts";

export const anonymousName = "Anonymous";

export function loadUser(): Middleware<AuthState> {
  return async (ctx: Context<AuthState>, next: Next): Promise<void> => {
    Object.assign(ctx.state, {
      sessionId: randomBytes(8).toString("base64url"),
      user: null,
      publicUser: { id: null, name: anonymousName, imageUrl: null },
    } satisfies AuthState);
    await next();
  };
}
