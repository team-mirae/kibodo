import { controller, http, use } from "@fastr/controller";
import { Context } from "@fastr/core";
import { inject, injectable } from "@fastr/invert";
import { CanonicalHandler } from "@fastr/middleware-canonical";
import { type RouterState } from "@fastr/middleware-router";
import { Shell, View } from "@keybr/pages-server";
import {
  type PageData,
  PageDataContext,
  type PageInfo,
  Pages,
} from "@keybr/pages-shared";
import { type AuthState } from "../auth/index.ts";
import { needsAnalyticsConsent } from "./consent.ts";

/**
 * Serves the shell of the five kibodo screens. The browser asks the backend
 * who the user is and loads the settings itself, so the shell carries no
 * user data.
 */
@injectable()
@controller()
@use(CanonicalHandler)
export class Controller {
  constructor(
    @inject("canonicalUrl") readonly canonicalUrl: string,
    readonly view: View,
  ) {}

  @http.GET("/")
  async practice(ctx: Context<RouterState & AuthState>) {
    return this.renderPage(ctx, Pages.practice);
  }

  @http.GET("/progress")
  async progress(ctx: Context<RouterState & AuthState>) {
    return this.renderPage(ctx, Pages.progress);
  }

  @http.GET("/settings")
  async settings(ctx: Context<RouterState & AuthState>) {
    return this.renderPage(ctx, Pages.settings);
  }

  @http.GET("/sign-in")
  async signIn(ctx: Context<RouterState & AuthState>) {
    return this.renderPage(ctx, Pages.signIn);
  }

  @http.GET("/about")
  async about(ctx: Context<RouterState & AuthState>) {
    return this.renderPage(ctx, Pages.about);
  }

  pageData(ctx: Context<RouterState & AuthState>): PageData {
    return {
      base: this.canonicalUrl,
      locale: "en",
      user: null,
      publicUser: ctx.state.publicUser,
      settings: null,
      analyticsConsent: needsAnalyticsConsent(
        ctx.request.headers.get("X-Vercel-IP-Country") ?? null,
      ),
    };
  }

  renderPage(ctx: Context<RouterState & AuthState>, page: PageInfo): string {
    ctx.response.type = "text/html";
    if (this.view.preloadHeaders.length > 0) {
      ctx.response.headers.append("Link", this.view.preloadHeaders);
    }
    return this.view.renderPage(
      <PageDataContext.Provider value={this.pageData(ctx)}>
        <Shell page={page} headers={ctx.request.headers} />
      </PageDataContext.Provider>,
    );
  }
}
