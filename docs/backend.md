# The kibodo backend

kibodo runs as two processes:

- **frontend server** (`packages/server`, shipped as `root/`). It serves the app and the static
  assets, but has no database and keeps no state. It forwards account and sync requests to the
  backend.
- **backend** (`packages/kibodo-backend`). This is the only process that touches the sqlite
  database: users, WebAuthn credentials, sessions, settings and typing results. It accepts nothing
  except sealed requests from the frontend server.

```
browser ──HTTPS──> frontend server ──kibodo-link (AES-256-GCM)──> backend ──> sqlite
         /_/webauthn/*, /_/whoami,                                   (node:sqlite, WAL)
         /_/sync/*, /_/account
```

The browser-facing HTTP API (`/_/webauthn/*`, `/_/whoami`, `/_/sync/data`, `/_/sync/settings`,
`DELETE /_/account`) is the same as before the split. `POST /_/visit` was added later, see
[Backups](#backups).

## The link protocol (`packages/kibodo-link`)

Every request and response between the frontend server and the backend is sealed with
AES-256-GCM using a 32-byte key that both sides hold. The protocol has no TLS and no handshake.

- **Framing.** A message is split into frames of at most 64 KiB, and each frame is encrypted
  separately with a fresh random 12-byte nonce. The first frame carries the JSON metadata
  (method/path/session for requests, status/session update/etag for responses), and the remaining
  frames carry the body. The last frame has a FINAL flag, so a truncated stream is detected.
  Bodies stream in both directions, so neither side holds a whole result history in memory to
  encrypt or decrypt it.
- **Binding.** Each frame's additional authenticated data binds the protocol version, the
  direction (`req`/`res`), the HTTP method, the path, the timestamp, the request id and the frame
  index. Because of this, a frame cannot be reordered, dropped, moved to another request, or
  reflected back as a response. A response is bound to the id of its request.
- **Replay.** The headers `x-kibodo-time` and `x-kibodo-id` carry the timestamp and a random
  request id. The backend rejects requests more than 60 s away from its own clock, and also
  rejects any request id it has already seen inside that window. The table of seen ids is capped
  at 100k entries and fails closed with 503 when it is full.
- **Rejection.** The backend does not reveal why a request was refused. Any request that is not
  sealed or does not authenticate gets a bare `401`, without a body or details.
- **Sessions.** The browser's session token lives in an HTTP-only `kibodo_session` cookie on the
  frontend origin. The frontend server copies it into the sealed metadata and sets or clears the
  cookie as the backend instructs. The backend stores only a SHA-256 of the token.

Since the transport is plain HTTP, the request line, the two headers and the sizes are visible to
anyone on the network path. The metadata and bodies (which include the session token, WebAuthn
payloads, settings and results) are not. Keep the backend on a private network anyway (see below).

## Configuration

Backend (`packages/kibodo-backend/deploy/backend.env.example`):

| variable                     | default                         | meaning                                              |
| ---------------------------- | ------------------------------- | ---------------------------------------------------- |
| `KIBODO_SHARED_KEY`          | required                        | 32 bytes, base64                                     |
| `KIBODO_SHARED_KEY_PREVIOUS` | empty                           | also accepted, while rotating                        |
| `KIBODO_ORIGIN`              | `http://localhost:3000`         | public origin of the frontend, the WebAuthn origin   |
| `KIBODO_RP_ID`               | hostname of `KIBODO_ORIGIN`     | WebAuthn relying party id                            |
| `KIBODO_HOST`                | `127.0.0.1`                     | listen address (the Docker image uses `0.0.0.0`)     |
| `KIBODO_PORT`                | `3001`                          |                                                      |
| `KIBODO_DATABASE`            | `/var/lib/kibodo/kibodo.sqlite` | sqlite file (`~/` is expanded, `:memory:` for tests) |
| `KIBODO_SESSION_MAX_AGE`     | `1209600` (14 days)             | sliding session lifetime, seconds                    |
| `KIBODO_MAX_USER_DATA`       | `67108864` (64 MiB)             | per-user typing results quota, bytes                 |
| `KIBODO_HANDLE_CHECK_MIN_MS` | `400`                           | least time a handle availability answer takes, ms    |

Frontend server (`.env.example`): `APP_URL` (its origin must equal `KIBODO_ORIGIN`),
`KIBODO_BACKEND_URL` (default `http://127.0.0.1:3001/`), `KIBODO_SHARED_KEY`,
`KIBODO_SHARED_KEY_PREVIOUS` and optionally `KIBODO_COOKIE_NAME`.

Generate a key with:

```shell
npm run keygen -w @keybr/kibodo-backend
```

Treat the key like a database password. Anyone who holds it can act as the frontend for any
session token they know.

### Rotating the key

1. Generate a new key.
2. Set the new key as `KIBODO_SHARED_KEY` on the backend, and move the old key to
   `KIBODO_SHARED_KEY_PREVIOUS`. Restart the backend. It now accepts both keys and answers each
   request with the key that request used.
3. Make the same change on the frontend server and restart it. It now seals with the new key, and
   still accepts responses sealed with the old one.
4. Once both sides run the new key, clear `KIBODO_SHARED_KEY_PREVIOUS` on both and restart.

## Running on an AWS t4g.micro

A t4g.micro (2 vCPU Graviton, 1 GiB RAM, arm64) has plenty of room. The backend is a single Node
process with no native modules (sqlite is built into Node, `node:sqlite`) and only one
third-party runtime dependency, `@simplewebauthn/server`.

Memory, measured on arm64 with `--max-old-space-size=256`:

| state                                                                                    | RSS               |
| ---------------------------------------------------------------------------------------- | ----------------- |
| idle                                                                                     | ~50–100 MiB       |
| 400 registrations + 400 MiB uploads (20 concurrent), then 100 concurrent 1 MiB downloads | ~140–265 MiB peak |

The JS heap stays around 20 MiB. The peak comes from body buffers in flight, so it grows with
concurrency, not with the number of users or the database size. The sqlite page cache is capped at
8 MiB (`PRAGMA cache_size`). Each request body is capped at about 2 MiB, and responses are
streamed. The systemd unit sets `MemoryHigh=384M`/`MemoryMax=512M`, which leaves about
half of the instance for the page cache and the OS.

Suggested instance setup:

- Amazon Linux 2023 or Debian 12, arm64. Use gp3 EBS for the root volume, plus a separate gp3
  volume (or a directory on the root volume) for `/var/lib/kibodo`.
- Put the instance in a private subnet, or in the same VPC as the frontend. The security group
  should allow inbound TCP 3001 **only from the frontend's security group**, with no public
  ingress. SSH through SSM Session Manager.
- The backend runs a single process on purpose, because it owns the sqlite file and the
  replay-guard table. Scale up, not out.

### With Docker

The image is built from the repository root (the build context is limited by
`packages/kibodo-backend/Dockerfile.dockerignore`):

```shell
docker build --platform linux/arm64 -f packages/kibodo-backend/Dockerfile -t kibodo-backend .
docker run -d --name kibodo-backend --restart unless-stopped \
  --memory 512m -p 10.0.0.2:3001:3001 \
  --env-file /etc/kibodo/backend.env \
  -v kibodo-data:/var/lib/kibodo \
  kibodo-backend
```

In the image, the backend listens on `0.0.0.0` inside the container. Publish the port only on the
private address. Because the backend refuses plaintext requests, the image's `HEALTHCHECK` sends a
sealed `GET /health` request, which needs `KIBODO_SHARED_KEY` in the container's environment.

### With systemd

Install Node ≥ 24 (`node:sqlite` and type stripping are required), copy `packages/kibodo-link`
and `packages/kibodo-backend` to `/opt/kibodo/packages/`, and install the runtime dependency:

```shell
cd /opt/kibodo && npm install --omit=dev @simplewebauthn/server@14
mkdir -p node_modules/@keybr && ln -s ../../packages/kibodo-link node_modules/@keybr/kibodo-link
sudo install -d -m 700 /etc/kibodo
sudo install -m 600 packages/kibodo-backend/deploy/backend.env.example /etc/kibodo/backend.env  # then fill it in
sudo cp packages/kibodo-backend/deploy/kibodo-backend.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now kibodo-backend
```

The unit runs as an unprivileged `kibodo` user, keeps the database in a systemd-managed
`StateDirectory`, and enables the usual sandboxing options.

## Backups

The database runs in WAL mode, so a plain file copy while the backend runs may not be consistent.
To take an online snapshot, use:

```shell
node lib/backup.ts /var/backups/kibodo-$(date +%F).sqlite      # or: npm run backup -- <file>
```

Run this from a daily timer, then upload the snapshot elsewhere (for example to S3 with a
lifecycle rule). EBS snapshots of the data volume also work as a second line. To restore, stop the
backend, replace `kibodo.sqlite` (and delete any `-wal`/`-shm` files next to it), then start it.

The database schema is versioned with `PRAGMA user_version`. A backend refuses to open a database
that has a newer schema than it knows. Version 2 made `user.name` the account handle: it gave
every existing user a valid, unique handle (keeping names that already were one), added a unique
index on `lower(name)`, and added `handle_reservation`, which holds a handle for a pending
registration until it is verified or its challenge expires.

Version 3 added `page_visit`, the number of pages visited per UTC day by people who opted out of
Vercel Analytics (`POST /_/visit`). It records nothing else. To read it:

```shell
sqlite3 -readonly kibodo.sqlite 'SELECT day, count FROM page_visit ORDER BY day'
```

Handles are 3–24 characters of `a-z`, digits and single hyphens, starting with a letter. A new
account may choose one (`POST /_/webauthn/register/options` with `{"handle": "..."}`; 400
`invalid-handle` or 409 `handle-taken`), otherwise it gets a random adjective-noun pair such as
`quiet-harbor`, with a number appended after repeated collisions. `GET
/_/webauthn/handle-suggestion` returns a free random one. The word lists are in
`packages/kibodo-backend/lib/data/handle-words.json`, see `scripts/handle-words.mjs` there.

## Development

```shell
npm run keygen -w @keybr/kibodo-backend           # once, put it into .env and the backend env
KIBODO_SHARED_KEY=... KIBODO_DATABASE=~/.local/state/kibodo/kibodo.sqlite \
  npm start -w @keybr/kibodo-backend               # backend on 127.0.0.1:3001
npm start                                          # frontend server on :3000
```

Tests:

```shell
cd packages/kibodo-link && npx tstest --test 'lib/**/*.test.ts'
cd packages/kibodo-backend && npx tstest --test 'lib/**/*.test.ts'
cd packages/server && npm run fast-test            # includes end-to-end proxy tests against an in-process backend
```
