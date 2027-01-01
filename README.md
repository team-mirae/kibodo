# kibodo

Touch typing for HHKB JIS purists.

<p align="center">
    <img src="docs/screenshots/practice.png" alt="kibodo practice screen, HHKB Professional JP" width="720"/>
</p>

kibodo builds each lesson from your slowest keys, drawn on the keyboard you actually own: the HHKB
Professional JP, the REALFORCE RC1 JIS, and their equivalents. It is a modified version of
[keybr.com](https://www.keybr.com/) by Aliaksandr Radzivanovich, made by Mirae Research.

No ads. No premium. No multiplayer.

## What it does

- **Adaptive lessons.** Every keystroke is recorded per key. Lessons start with a few common letters
  and add the next one once your current keys reach the target speed.
- **Your keyboard, drawn exactly.** HHKB Professional JP (69 keys) and REALFORCE RC1 JIS (82 keys),
  with kana legends, the real bottom rows and Control left of A. The next key is highlighted, and
  "Never use right Shift" (on by default) always points at the left Shift.
- **Four English modes**, switched in the header or with Option/Alt+1 to 4:
  - `modern`: a modern English word list built from SCOWL, US spelling.
  - `classic`: the original keybr.com word list.
  - `code`: verbatim excerpts of real source code (Rust, JavaScript, Swift, C++) from
    [bada](https://github.com/team-mirae/bada), pinned to one commit.
  - `literature`: passages from public-domain books, starting with a modernized _The Wealth of
    Nations_ by Adam Smith.
- **English, Korean and Japanese lessons**, switched with `ABC | 가 | かな` at the right of the top
  bar. Only the words and the key legends change, the interface stays English. Keep the system on
  English input: kibodo composes the characters from the physical keys.
  - Japanese: real words with furigana and a suitable particle, typed with the kana on the keys or in
    romaji.
  - Korean: 2-set, 3-set popular (390), 3-set final (391) or 3-set unshifted.
  - In Korean and romaji lessons, the word you type forms right below the word you read.
- **Raw numbers.** Speed is characters (or actual words) per minute from your recorded keystrokes,
  with no smoothing and no five-characters-per-word conversion. CPM is the default.
- **Optional accounts.** Without an account your progress stays in the browser. To keep it across
  devices, sign up with a passkey or a hardware security key and a handle of your choice (or a
  random one). There is no email and no password.

<p align="center">
    <img src="docs/screenshots/practice-rc1.png" alt="REALFORCE RC1 JIS" width="360"/>
    <img src="docs/screenshots/practice-code.png" alt="code mode" width="360"/>
</p>
<p align="center">
    <img src="docs/screenshots/practice-literature.png" alt="literature mode" width="360"/>
    <img src="docs/screenshots/progress.png" alt="progress" width="360"/>
</p>
<p align="center">
    <img src="docs/screenshots/settings.png" alt="settings" width="360"/>
    <img src="docs/screenshots/sign-in.png" alt="sign in with a passkey" width="360"/>
</p>

## Will more keyboards be added?

Yes, as long as they meet all of the following criteria:

- It is a JIS (Japanese layout) keyboard, capable of typing the kana input without key chords.
- The key to the immediate left of the QWERTY-equivalent position A is control.
- There is no caps lock in the home row.

## Architecture

- **Frontend server** (`packages/server`, served from `root/`): renders the five pages (`/`,
  `/progress`, `/settings`, `/sign-in`, `/about`) and forwards the account and sync API. It stores
  nothing.
- **Backend** (`packages/kibodo-backend`): the only process with a database (`node:sqlite`). It owns
  accounts, passkeys, sessions, settings and typing results. It is sized for an AWS t4g.micro.
- **Link** (`packages/kibodo-link`): every request and response between the two is sealed with
  AES-256-GCM under a shared key, with replay and clock-skew protection.

See [docs/backend.md](docs/backend.md) for configuration, deployment, key rotation and backups.

## Development

Requires Node.js 26.

```shell
npm install
cp .env.example .env
npm run keygen -w @keybr/kibodo-backend    # put the key into .env as KIBODO_SHARED_KEY
KIBODO_SHARED_KEY=... KIBODO_DATABASE=~/.local/state/kibodo/kibodo.sqlite \
  npm start -w @keybr/kibodo-backend      # backend on 127.0.0.1:3001
npm run compile && npm run build-dev
npm start                                 # frontend on http://localhost:3000
```

Tests, lint and formatting:

```shell
npm test
npm run lint && npm run stylelint
npm run format
```

The screenshots above are taken from a running instance with
`node scripts/screenshots.mjs [url] [out-dir]` (headless Chrome; it types a few lessons first in a
throwaway profile).

## Credits and licenses

- kibodo is free software under the [GNU Affero General Public License v3.0](LICENSE). If you run a
  modified version for others, you must offer them its source code.
- Based on [keybr.com](https://www.keybr.com/)
  ([github.com/aradzie/keybr.com](https://github.com/aradzie/keybr.com)) by Aliaksandr
  Radzivanovich.
- The modern word list and the handle words come from
  [SCOWL](https://github.com/en-wl/wordlist) by Kevin Atkinson; see
  `packages/keybr-content-words/lib/data/words-en-modern.LICENSE.txt` and `packages/kibodo-backend/lib/data/handle-words.LICENSE.txt`.
- Code excerpts come from [bada](https://github.com/team-mirae/bada) by Mirae Research, MIT; see
  `packages/kibodo-code/lib/data/LICENSE-bada.txt`.
- _The Wealth of Nations_ (1776) by Adam Smith is in the public domain.

Made by Mirae Research.
