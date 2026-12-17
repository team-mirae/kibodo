import { Application } from "@fastr/core";
import {
  type Binder,
  Container,
  inject,
  type Module,
  provides,
} from "@fastr/invert";
import { compress } from "@fastr/middleware-compress";
import { conditional } from "@fastr/middleware-conditional";
import { staticFiles } from "@fastr/middleware-static-files";
import { ManifestModule } from "./assets.ts";
import { loadUser } from "./auth/index.ts";
import { BackendModule } from "./backend/index.ts";
import { cacheControl } from "./cachecontrol.ts";
import { ErrorHandler, NotFoundPage } from "./error/index.ts";
import { mainRoutes } from "./routes.ts";

export const kMain = Symbol();

export class ApplicationModule implements Module {
  configure({ load }: Binder) {
    load(new BackendModule());
    load(new ManifestModule());
  }

  @provides({ id: Application, name: kMain, singleton: true })
  provideMain(
    container: Container,
    @inject("publicDir") publicDir: string,
  ): Application {
    return new Application(container, { behindProxy: true })
      .use(ErrorHandler)
      .use(conditional())
      .use(compress())
      .use(staticFiles(publicDir, { cacheControl }))
      .use(loadUser())
      .use(mainRoutes())
      .use(NotFoundPage);
  }
}
