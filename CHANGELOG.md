# testing

## 3.1.0 (2026-12-31)
**Nobody else on the same computer can look in any more.** `game-shot` shows the page at an address that ends in a secret word, from a small server of its own (`files.mjs`), no longer with python3; before, the whole folder was open to every user of the computer while the checks ran. Chrome is asked over a pipe instead of a port. A page opens at `/<word>/dist/index.html` now, so it must not ask for files by a path that begins with `/`.
`browser.mjs` still takes `port`, but only Firefox needs it.
New in `steps.js`, from checks that several games had written for themselves: `fits()` is whether the text of the line "say", or of another element, fits into it, and `painted(500)` counts what is drawn on canvases in half a second, 0 when the page rests.

## 3.0.0 (2026-12-31)
**`over` of `account.js`, how many writes began before the last had ended, is called `overlaps` now.** `steps.js` has `over()`: is the next level offered? Seven games had written it for themselves.
New in `steps.js`: `until(() => ...)` waits for a thing and not for a time, and `drag` takes the kind of pointer as its fourth argument, `"touch"` or `"mouse"`.
The entries `scale` and `browsers` of `dev/checks.json` are gone, no game used them. `BROWSERS=firefox npm test` still works.
`game-speed` measures how heavy and how quick a game is on a phone made up by Chrome, and fails when something is over the limits in `dev/speed.json`: what a first visit loads and how long it takes, what each action needs, how much memory the pictures fill, and whether anything is left behind. Its first lines say how it is used. The phone itself is `phone.mjs`, for a script of your own; `browser.mjs` has `devtools` for it.

## 2.1.2 (2026-12-31)

A browser has 40 seconds to start instead of 10 (Chrome) and 20 (Firefox). The first start on a fresh computer took 11, and a check failed with "Chrome didn't start".

## 2.1.1 (2026-12-31)

The code is laid out by Prettier now, one statement to a line. It does the same as before.

## 2.1.0 (2026-12-30)
`steps.js` has the words nearly every game had written for itself: `S(5)` opens level 5, `still()` waits until nothing moves, `say()`, `same(a, b)`, and `look()`, a number for the picture. A word in the game's own `dev/help.js` still wins.
`game-sheet` puts pictures side by side on one sheet.
A script that uses `browser.mjs` by itself takes its browser with it when it is stopped. 48 were found running after two test runs were cut off.

## 2.0.1 (2026-12-30)
`game-shot` waits 20 seconds for its web server instead of 6. On a busy computer checks failed with "The web server didn't start".

## 2.0.0 (2026-12-27)
**Every page check now runs in Chrome and in Firefox.** A game has to: run `npx game-firefox` once on the computer (it gets Firefox from Mozilla into `~/.cache/game-kit`), and mend what only worked in Chrome. `BROWSERS=chrome npm test` asks for one of them.
Steps can start with `@finger`, `@mouse` or `@keys`: real input through the browser. `browser.mjs` gives a game's own script the same words for both browsers. Six pages play at a time. Pictures of a check go in a folder for each browser and size.

## 1.0.1 (2026-12-27)
Stopped halfway (a time limit, Ctrl-C, or its parent is gone), `game-shot` and `game-checks` stop their Chrome and their web server. Two were found running after 100 minutes.

## 1.0.0 (2026-12-27)
A package of its own, taken out of game-kit 2.2.0. New: `checks.mjs` asks the computer for free ports, plays `dist/` when there is one, and finds the words for steps (`steps.js`, `account.js`, `film.js`) by their name alone.
