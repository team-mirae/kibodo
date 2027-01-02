# CLAUDE.md

This file provides guidance to coding agents (Claude, Codex, Gemini, etc) when working with code in
this repository. `AGENTS.md` and `GEMINI.md` are symlinks to this file; edit `CLAUDE.md` only.

## What this is

kibodo (`team-mirae/kibodo`) is Mirae Research's fork of [keybr.com](https://github.com/aradzie/keybr.com),
a NodeJS/React web app that teaches touch typing by generating lessons targeting a user's weakest
keys. It's an npm workspaces monorepo built with `lage` as the task runner across ~75 packages under
`packages/*`. Package names and code identifiers still use the upstream `keybr` / `@keybr/*` naming;
don't rename them.

## Git and GitHub

- `origin` (`https://github.com/team-mirae/kibodo.git`) is the only remote. There is no
  `upstream` remote: the repo is a GitHub fork of `aradzie/keybr.com` (credited in the README and
  LICENSE), but nothing is pulled from or contributed back to it. Don't add one.
- Commit directly to `master` and push to `origin master`. No feature branches or pull requests
  unless asked.
- Never push to, open issues on, or open PRs against `aradzie/keybr.com`.
- Never set a `gh` default repository (`gh repo set-default`); pass `--repo team-mirae/kibodo`
  explicitly on every `gh` command. `gh repo clone` of a fork adds an `upstream` remote marked
  `gh-resolved = base` (parent as default); `npm install` removes both via
  `scripts/no-gh-default.js`. Clone with `--no-upstream` to avoid it entirely.

## Common commands

Run from the repo root unless noted otherwise.

```shell
npm install                          # installs deps, then runs husky + patch-package via postinstall
npm run compile                      # tsc across all packages (via lage, incremental)
npm run build-dev                    # webpack dev build
npm run build                        # webpack production build
npm test                             # runs every package's `test` script via lage
npm run lint                         # eslint over the whole repo
npm run lint-fix
npm run stylelint                    # stylelint over *.less/*.css
npm run format                       # prettier --write
npm start                            # starts the frontend server (root/index.js), needs compile+build first
npm start -w @keybr/kibodo-backend   # starts the backend (sqlite) on 127.0.0.1:3001
npm run watch                        # webpack --watch, run alongside `npm start` for live rebuilds
```

Config comes from `.env` (or a global `/etc/keybr/env`) copied from `.env.example`. The frontend
needs `KIBODO_BACKEND_URL` and `KIBODO_SHARED_KEY`; the backend needs the same `KIBODO_SHARED_KEY`
plus `KIBODO_DATABASE`. Generate a key with `npm run keygen -w @keybr/kibodo-backend`. See
`docs/getting_started.md` and `docs/backend.md`.

Backend tests use an in-memory sqlite database, so `npm test` needs no services. `packages/server`
also has a `fast-test` script.

### Running a single package or test

Each package has its own `compile`/`test` scripts (see `packages/<name>/package.json`). Tests run
on Node's built-in test runner via the repo's own `tstest` wrapper (`packages/tsl/tstest`), not
Jest/Vitest:

```shell
cd packages/keybr-lesson
npx tstest --test 'lib/**/*.test.{ts,tsx}'      # all tests in this package
npx tstest --test lib/some/File.test.ts          # a single test file
```

Some packages need extra environment setup, loaded via `--import`, e.g. React/DOM-dependent
packages add `--import=@keybr/test-env-bundler` and/or `--import=@keybr/test-env-browser`, and
`@keybr/server` adds `--import=@keybr/test-env-server` (see that package's `test`/`fast-test`
scripts). Copy the exact `test` script from the target package's `package.json` rather than
guessing the imports.

To run compile/test for one package (with its dependency graph) instead of the whole repo, use
lage's scoping, e.g. `npx lage test --scope @keybr/lesson`.

## Architecture

### Workspace layout

- `packages/keybr-*` — shared library packages (`@keybr/foo`) inherited from keybr.com, each with
  `lib/` source, `tsconfig.json`, and its own `package.json` declaring intra-repo deps via
  `"@keybr/x": "*"`. Compiled output/types land in `.types/` (gitignored).
- `packages/page-kibodo` — the whole UI: the five screens (Practice `/`, Progress `/progress`,
  Settings `/settings`, Sign in `/sign-in`, About `/about`), the SVG keyboard renderer, settings,
  the WebAuthn account client and the Option/Alt+1–4 mode shortcuts.
  `lib/analytics` runs Vercel Analytics in production builds and the opt-out; someone who opted out
  only adds one to a daily visit count in the backend. In the EU, EEA and UK, or if the country is
  unknown, it is opt-in (`packages/server/lib/app/page/consent.ts`). Keep `lib/about/analytics.ts`, the
  description of the collected data, in step with it.
- `packages/kibodo-ui` — design tokens (Mirae Research: Space Grotesk/Space Mono, paper, ink, one
  red accent) and shared components (top bar, cards, toggles, segmented switch).
- `packages/kibodo-code` — verbatim source excerpts from bada, pinned to one commit (`scripts/`
  regenerates and verifies them). `packages/kibodo-literature` — public-domain passages (The
  Wealth of Nations), regenerated with `scripts/extract.mjs`.
- `packages/kibodo-cjk` — Japanese and Korean words (`lib/data`, selected by `scripts/build-*.mjs`
  from JMdict and a frequency list, see `lib/data/LICENSE.txt`), the particles each Japanese word
  takes, and the kana, romaji and hangul keystroke converters. `StrokeLesson` in `keybr-lesson`
  generates the lessons; `StrokeText` in `keybr-textinput` separates what is drawn from what is
  typed. `scripts/layouts.mjs` writes the layout tables in `keybr-keyboard`.
- `packages/keybr-pages-shared`, `keybr-pages-browser`, `keybr-pages-server` — route table and
  shared shell, the client entry point (mounts `page-kibodo`), and SSR rendering of the shell.
- `packages/server` — the Fastr-based (`@fastr/*`) frontend server. It renders the five pages and
  proxies `/_/webauthn/*`, `/_/whoami`, `/_/sync/*`, `/_/account` and `/_/visit` to the backend. It
  has no database. `root/index.js` is the process entrypoint.
- `packages/kibodo-backend` — the only process with a database (`node:sqlite`): users with
  handles, passkey/security-key credentials, sessions, settings and typing results. Schema is
  versioned with `PRAGMA user_version` in `lib/db.ts`; handle rules are in `lib/handle.ts`.
- `packages/kibodo-link` — the AES-256-GCM shared-key protocol between frontend server and backend
  (framing, replay and skew checks, key rotation).
- `root/` — the bundled frontend server and browser assets (webpack output). It is self-sufficient
  and is what `npm start` / `npm run start-docker` run. The backend ships separately
  (`packages/kibodo-backend/Dockerfile`, `packages/kibodo-backend/deploy/kibodo-backend.service`).
- `packages/keybr-lesson`, `keybr-phonetic-model*`, `keybr-textinput*`, `keybr-result*` — the core
  typing-lesson domain logic: lesson generation from weak-key statistics (`Vocabulary`: modern,
  classic, code, literature), keystroke capture, raw CPM/WPM.
- `packages/keybr-keyboard` — layouts and geometries; kibodo uses `Layout.EN_JP` for English,
  `JA_KANA`/`JA_ROMAJI` and `KO_2SET`/`KO_3SET_*` for Japanese and Korean, with
  `Geometry.HHKB_JP` and `Geometry.REALFORCE_RC1_JIS`.
- `packages/keybr-content-words` — word lists: `words-en-modern.json` (SCOWL) and the classic
  `words-en.json`.
- `packages/tsl` — the in-house TypeScript loader/test runner (`tsnode`, `tstest`) used by every
  package's `compile`/`test` scripts instead of ts-node/Jest.
- `packages/test-env-*` — shared test setup packages (`--import`ed by `tstest`, see above).
- `scripts/` — repo maintenance scripts (translation extraction, config lint, README screenshots),
  run via `node scripts/<name>`.

### Build/task pipeline

`lage.config.js` defines the pipeline: `compile` depends on `^compile` (upstream packages compile
first) and `test` depends on `^test`. `npm run compile`/`npm test` at the root fan out through this
graph with caching; use `--no-cache` (already default in the root scripts) when you need a clean
run.

Webpack (`webpack.config.js`) bundles the browser entry from `keybr-pages-browser` for `npm run
build`/`build-dev`/`watch`; `webpack-manifest.js` wires the resulting asset manifest into the
server for SSR.

### i18n

The interface is English only, in US spelling, also in Japanese and Korean lessons. Strings still
go through `react-intl`; run `npm run translate` (`scripts/translate.js`) after changing them. See
`docs/custom_keyboard.md` for adding a keyboard.

### Linting conventions

- ESLint (`eslint.config.js`) enforces `simple-import-sort`, a custom `@keybr/scripts` eslint
  plugin, and `formatjs` message lint, on top of `typescript-eslint` + `react`/`react-hooks`
  recommended configs. `packages/server/**` and `*.test.{ts,tsx}` are exempted from the
  `react-hooks` ruleset.
- Pre-commit (`husky` + `lint-staged`) runs `prettier --write` + `eslint --fix` on staged
  `js/ts/tsx`, and `prettier --write` + `stylelint --fix` on staged `less/css`.
