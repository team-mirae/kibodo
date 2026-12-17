import { keyRingFromEnv, LinkClient } from "@keybr/kibodo-link";

// Sends a sealed request to the local backend, exits with 0 if it answers.
// Used by the Docker HEALTHCHECK, since the backend refuses plaintext requests.

const port = process.env.KIBODO_PORT || "3001";
const client = new LinkClient({
  url: `http://127.0.0.1:${port}/`,
  keys: keyRingFromEnv(),
  timeoutMs: 5000,
});
try {
  const { meta } = await client.fetch("GET", "/health", { session: null });
  process.exitCode = meta.status === 200 ? 0 : 1;
} catch (err) {
  console.error(String(err));
  process.exitCode = 1;
} finally {
  client.close();
}
