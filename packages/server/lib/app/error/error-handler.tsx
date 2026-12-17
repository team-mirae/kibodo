import { type Context, type HandlerObject, type Next } from "@fastr/core";
import { ApplicationError, type ErrorBody } from "@fastr/errors";
import { inject, injectable } from "@fastr/invert";
import {
  isClientError,
  isServerError,
  statusMessage as statusMessageOf,
} from "@fastr/status";
import { Logger } from "@keybr/logger";
import {
  type ErrorDetails,
  ErrorPage,
  inspectError,
  Shell,
  View,
} from "@keybr/pages-server";
import { PageDataContext, Pages } from "@keybr/pages-shared";
import { anonymousName } from "../auth/middleware.ts";

@injectable()
export class ErrorHandler implements HandlerObject {
  constructor(readonly view: View) {}

  async handle(ctx: Context, next: Next): Promise<void> {
    try {
      await next();
    } catch (err: any) {
      if (
        "code" in err &&
        (err.code === "ECONNRESET" || err.code === "EPIPE")
      ) {
        ctx.request.req.destroy();
        ctx.response.res.destroy();
      } else {
        this.handleError(ctx, err);
      }
      return;
    }

    if (ctx.response.body == null) {
      const { statusCode, statusMessage = statusMessageOf(statusCode) } =
        ctx.response.res;
      if (isClientError(statusCode) || isServerError(statusCode)) {
        this.report(ctx, {
          expose: true,
          status: statusCode,
          message: statusMessage,
        });
      }
    }
  }

  handleError(ctx: Context, err: Error) {
    const { method, url, headers } = ctx.request.req;
    const req = { method, url, headers };
    if (err instanceof ApplicationError) {
      Logger.debug(err, "Application error", req);
      const { status, body } = err;
      ctx.response.status = status;
      ctx.response.body = body;
      ctx.response.type = ApplicationError.MIME_TYPE;
    } else {
      const details = inspectError(err);
      if (details == null) {
        Logger.error(err, "Unknown error", req);
      } else {
        if (isServerError(details.status)) {
          Logger.error(err, "Server error", req);
        }
        if (isClientError(details.status)) {
          Logger.debug(err, "Client error", req);
        }
        if (details.expose) {
          this.report(ctx, details);
        } else {
          this.report(ctx, {
            expose: true,
            status: 500,
            message: "Internal Server Error",
          });
        }
      }
    }
  }

  report(ctx: Context, details: ErrorDetails) {
    const { status, message } = details;
    ctx.response.status = status;
    ctx.response.statusText = message;
    switch (ctx.request.negotiateType("text/html", "application/json")) {
      case "text/html":
        ctx.response.body = this.view.renderPage(<ErrorPage error={details} />);
        ctx.response.type = "text/html";
        break;
      case "application/json":
        ctx.response.body = { error: { message } } satisfies ErrorBody;
        ctx.response.type = ApplicationError.MIME_TYPE;
        break;
      default:
        ctx.response.body = message;
        ctx.response.type = "text/plain";
        break;
    }
  }
}

/**
 * The last handler: a GET for an HTML page that no route took loads the app,
 * which shows its own not-found screen with Ctrl the cat, with status 404.
 * Other requests fall through to the plain 404.
 */
@injectable()
export class NotFoundPage implements HandlerObject {
  constructor(
    readonly view: View,
    @inject("canonicalUrl") readonly canonicalUrl: string,
  ) {}

  async handle(ctx: Context, next: Next): Promise<void> {
    await next();
    if (
      ctx.response.body == null &&
      !ctx.response.hasStatus &&
      ctx.request.method === "GET" &&
      !ctx.request.path.startsWith("/assets/") &&
      !ctx.request.path.startsWith("/_/") &&
      (ctx.request.headers.get("Accept") ?? "").includes("text/html")
    ) {
      ctx.response.status = 404;
      ctx.response.type = "text/html";
      ctx.response.body = this.view.renderPage(
        <PageDataContext.Provider
          value={{
            base: this.canonicalUrl,
            locale: "en",
            user: null,
            publicUser: { id: null, name: anonymousName, imageUrl: null },
            settings: null,
          }}
        >
          <Shell page={Pages.notFound} headers={ctx.request.headers} />
        </PageDataContext.Provider>,
      );
    }
  }
}
