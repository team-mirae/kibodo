# Getting started

kibodo is a Node.js monorepo (npm workspaces, `lage` as the task runner). It runs as two processes:
the frontend server, which renders the pages and stores nothing, and the backend, which owns the
sqlite database. They talk over an encrypted link with a shared key. See
[backend.md](backend.md) for the details.

## Prerequisites

Node.js 26. With [nvm](https://github.com/nvm-sh/nvm): `nvm install 26 && nvm use 26`.

## Install and set up

```shell
git clone https://github.com/team-mirae/kibodo.git
cd kibodo
npm install
cp .env.example .env
```

If you use the GitHub CLI instead of `git clone`: the repository is a GitHub fork of `aradzie/keybr.com`, and a plain `gh repo clone` makes
that parent the default repository for every `gh` command (an `upstream` remote with
`gh-resolved = base`). `npm install` removes that remote (`scripts/no-gh-default.js`), but cloning with
`gh repo clone team-mirae/kibodo --no-upstream` avoids it entirely.

Generate the shared key once and put it into `.env` as `KIBODO_SHARED_KEY`:

```shell
npm run keygen -w @keybr/kibodo-backend
```

The frontend reads `.env` from the repository root, or a global `/etc/keybr/env`.

## Build and run

Start the backend (it creates the database on first run):

```shell
KIBODO_SHARED_KEY=... KIBODO_DATABASE=~/.local/state/kibodo/kibodo.sqlite \
  npm start -w @keybr/kibodo-backend
```

In another shell, compile, bundle and start the frontend:

```shell
npm run compile
npm run build-dev
npm start
```

The app is at [http://localhost:3000/](http://localhost:3000/). To rebuild the bundle on every
change, run `npm run watch` next to `npm start`.

## Test and lint

```shell
npm test
npm run lint
npm run stylelint
npm run format
```

To work on one package with its dependencies, scope lage, for example
`npx lage compile test --scope @keybr/page-kibodo`.

## Screenshots

With both processes running, `node scripts/screenshots.mjs [url] [out-dir]` retakes the README
screenshots in a throwaway headless Chrome profile (defaults: `http://localhost:3000`,
`docs/screenshots`).

## Docker

`docker compose up --build` runs both processes. Put `KIBODO_SHARED_KEY` (and, for a public host,
`APP_URL` and `KIBODO_ORIGIN`) into a `.env` file next to `docker-compose.yaml`. The backend image
alone is described in [backend.md](backend.md).
