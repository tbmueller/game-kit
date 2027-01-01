# starter

## 1.5.1 (2026-12-31)
The checks don't need python3 any more, and the notes for agents say so.

## 1.5.0 (2026-12-31)
A new game measures itself: `npm test` ends with `game-speed`, with limits in `dev/speed.json` for a visit, a move, the list of levels, and what is left behind.
Uses `ink` for the canvas, and has names that say what they are. A new game gets its README, `.gitignore` and `.prettierignore` from files, and its packages by the short address `github:tbmueller/game-kit#save-1.0.0`.

## 1.4.2 (2026-12-31)

**Fixed: `dev/hand.txt` went on before level 4 was open**, so on a slow computer its checks failed. `dev/help.js` has `until(() => ...)`, which waits for a thing and not for a time.

## 1.4.1 (2026-12-31)

The code is laid out by Prettier now, one statement to a line. It does the same as before.

## 1.4.0 (2026-12-30)
A new game keeps a list of finished levels, joined between devices, with `done`.

## 1.3.0 (2026-12-29)
New games talk to the player with `say`.

## 1.2.0 (2026-12-27)
New games are checked in Chrome and Firefox (testing 2), also with a real finger, mouse and keys: `dev/hand.txt`.

## 1.1.0 (2026-12-27)
A new game gets an `AGENTS.md`.

## 1.0.0 (2026-12-27)
The starter game of game-kit 2.2.0, and `npm run new`.
