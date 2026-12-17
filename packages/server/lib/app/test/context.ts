import { afterEach, beforeEach } from "node:test";
import { Container } from "@fastr/invert";
import { ConfigModule } from "@keybr/config";
import { generateKey, LinkClient, makeKeyRing } from "@keybr/kibodo-link";
import { removeDir } from "@sosimple/fsx";
import { ServerModule } from "../../server/module.ts";
import { ApplicationModule } from "../module.ts";

export class TestContext extends Container {
  /**
   * @param client The link to a test backend. By default, a link to a backend
   *               that is down, which is all that the pages need.
   */
  constructor(client: LinkClient | null = null) {
    super();
    this.load(new ConfigModule());
    this.load(new ApplicationModule());
    this.load(new ServerModule());
    this.bind(LinkClient).toValue(
      client ??
        new LinkClient({
          url: "http://127.0.0.1:9/",
          keys: makeKeyRing(generateKey()),
          timeoutMs: 1000,
        }),
    );
    beforeEach(async () => {
      await removeDir(this.get("dataDir"));
    });
    afterEach(async () => {
      await removeDir(this.get("dataDir"));
    });
  }
}
