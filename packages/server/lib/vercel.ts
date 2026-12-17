import { type IncomingMessage, type ServerResponse } from "node:http";
import { Application } from "@fastr/core";
import { Container } from "@fastr/invert";
import { Manifest } from "@keybr/assets";
import { ConfigModule } from "@keybr/config";
import { LinkClient } from "@keybr/kibodo-link";
import { ApplicationModule, kMain } from "./app/index.ts";
import { ServerModule } from "./server/module.ts";

/**
 * The frontend server as a single Vercel function. Vercel serves the static
 * assets itself and sends every other request here. Unlike `main.ts` there
 * is no cluster and no listening socket; the configuration comes from the
 * project's environment variables.
 */
let callback: ((req: IncomingMessage, res: ServerResponse) => void) | null =
  null;

function handler(req: IncomingMessage, res: ServerResponse): void {
  if (callback == null) {
    const container = new Container();
    container.load(new ConfigModule());
    container.load(new ApplicationModule());
    container.load(new ServerModule());
    container.get(Manifest); // Sanity check.
    container.get(LinkClient); // Fail early if the shared key is missing.
    callback = container.get(Application, kMain).callback();
  }
  callback(req, res);
}

export default handler;
