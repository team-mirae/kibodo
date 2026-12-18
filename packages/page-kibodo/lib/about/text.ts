// Generated from the approved design (kibodo-design/About.dc.html and
// changes.txt). The copy is verbatim, do not edit it by hand.

export const about = {
  title: "Touch typing for HHKB JIS purists.",
  intro:
    "kibodo builds each lesson from your slowest keys, drawn on the keyboard you actually own: the HHKB Professional JP, the REALFORCE RC1 JIS, and their equivalents.",
  tagline: "No ads. No premium. No multiplayer. English lessons only.",
  license:
    "kibodo is free software under the GNU Affero General Public License v3.0. It is a modified version of keybr.com by Aliaksandr Radzivanovich.",
  source: "github.com/team-mirae/kibodo",
  madeBy: "Mirae Research",
  whyTitle: "Why was this made?",
  why: [
    "I couldn't stand caps lock being left of A. That is objectively wrong.",
    "As an HHKB JIS purist, it was my obligation to implement the correct layout in this wonderful app.",
  ],
  moreTitle: "Will more keyboards be added?",
  more: "Yes, as long as they meet all of the following criteria:",
  criteria: [
    "It is a JIS (Japanese layout) keyboard, capable of typing the kana input without key chords.",
    "The key to the immediate left of the QWERTY-equivalent position A is control.",
    "There is no caps lock in the home row.",
  ],
  whoTitle: "Who are you?",
  who: "I make keyboard stuff.",
  whoLink: "Check me out!",
  changes: [
    "Renamed to kibodo, with a new interface designed from scratch.",
    "Added the HHKB Professional JP keyboard (69 keys) and its equivalents.",
    "Added the REALFORCE RC1 JIS keyboard (82 keys) and its equivalents.",
    "Kana are printed on the keys alongside the Latin labels.",
    "HHKB Professional JP bottom row: Fn, 半/全, ⌥, ⌘, 英数, Space, かな, カタカナ, ⌥, Fn, then the arrow keys.",
    "REALFORCE RC1 JIS bottom row: the same, without the right Fn; Caps Lock sits right of the left Fn.",
    "All other keyboards and layouts are removed.",
    "The HHKB Professional JP is the default keyboard.",
    "Characters per minute is the default speed unit.",
    "Speed is the raw figure computed from your recorded keystrokes, with no adjustment.",
    'New "Never use right shift" setting, on by default.',
    "Text size scales with the browser window instead of the monitor.",
    "English is the only lesson and interface language, in US spelling.",
    "New modern English word list from permissively licensed sources; the original list remains as the classic mode.",
    "New code mode for typing real source code: verbatim excerpts from bada (Rust, JavaScript, Swift and C++), used under its MIT license. Switch between modern, classic, code and literature below the keyboard, or with Option/Alt+1 to 4.",
    "New literature mode for typing passages of public-domain books, starting with a modernized The Wealth of Nations by Adam Smith. Pick the book from the switch that replaces the keys strip.",
    "Accounts are optional and use only a passkey or hardware security key. Without one, progress stays in your browser.",
    "Removed email and social sign-in.",
    "Removed multiplayer and high scores.",
    "Removed ads and premium.",
    "Removed the old interface and its routes.",
    "Source code moved to github.com/team-mirae/kibodo.",
    "Removed the upstream git remote to keybr.com: gh repo clone made it the GitHub CLI's default repository, as gh repo set-default does, so gh commands went to keybr.com.",
  ],
} as const;
