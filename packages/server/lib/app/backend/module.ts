import { type Binder, type Module, provides } from "@fastr/invert";
import { Env } from "@keybr/config";
import { keyRingFromEnv, LinkClient } from "@keybr/kibodo-link";

export class BackendModule implements Module {
  configure({ bind }: Binder): void {
    bind("sessionCookie").toValue(
      Env.getString("KIBODO_COOKIE_NAME", "kibodo_session"), //
    );
  }

  @provides({ id: LinkClient, singleton: true })
  provideLinkClient(): LinkClient {
    return new LinkClient({
      url: Env.getString("KIBODO_BACKEND_URL", "http://127.0.0.1:3001/"),
      keys: keyRingFromEnv(process.env),
    });
  }
}
