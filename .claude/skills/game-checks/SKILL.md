---
name: game-checks
description: Write, run and repair the automatic checks of a game built on game-kit, playing the real page in headless Chrome and Firefox (dev/checks.json, dev/*.txt, dev/help.js, game-checks, game-shot). Use when adding a feature or fixing a bug in a game, when a check fails or is flaky, and to take pictures of a game.
---
# Checks

`npm test` builds `dist/` and runs `dev/checks.json`: `node` lists commands, `page` lists steps to play with `size` (one or a list), `inject` and `calm`. All run side by side, 90 seconds each at most.

**Every page check runs in Chrome and in Firefox.** `BROWSERS=firefox npm test` asks for one of them, `npx game-firefox` gets Firefox once on a new computer. Don't take a browser out of the plan to make a check pass. Safari isn't covered: say so if it matters.

    { "node": ["dev/rules.mjs"], "page": [
      { "steps": "dev/play.txt", "size": ["390x844", "360x600", "740x360", "1440x900"], "inject": ["steps.js", "dev/help.js"] },
      { "steps": "dev/calm.txt", "calm": true, "inject": ["steps.js", "dev/help.js"] },
      { "steps": "dev/saving.txt", "inject": ["account.js", "steps.js", "dev/help.js"] } ]}

## Steps
- One line is one step. It is JavaScript in the page, with `await`. `return ["what should be true", x === 1, x]` fails if any entry is `false`; put the value you saw last, so a failure explains itself.
- `@finger return [[x, y], [x2, y2]]` drags with a real finger through the browser, one point is a tap; `@mouse` the same; `@keys return ["Tab", "Enter"]` types. `mid("#undo")` is the middle of an element. The helpers `drag`, `press` and `key` only make events up inside the page: good for speed, but blind for `touch-action`, focus and things lying on top.
- `|| name` at the very end takes a picture. `||` elsewhere is just "or".
- `const` lives for one line. Use `window.x =` to keep something.
- `steps.js` gives `wait until press text drag key saved outside small crowded squint`, and for a game with the usual ids `S(5) still say over same look`. `account.js` stands in for the Claude account: `cloud()`, `elsewhere(save)`, `writes`, `fail = 1`. `film.js` looks at every frame. Read their first lines.
- `pretend.js` in `together` is a made-up server with friends (`node_modules/@coven/together/pretend.js` in `inject`, before the game's `dev/pal.js`).
- `dev/help.js` holds this game's own words, such as `tap(3)`, and wins over `steps.js`. **It runs before the page exists**, so look elements up inside functions, never at the top.
- The game shows what it needs through `window.Game`, with getters only.

## What every game has
1. Opens, says what to do, nothing sticks out (`outside`), is too small (`small`) or overlaps (`crowded`), at all four sizes.
2. A move, undo, a hint, start over, a reload in the middle, hints alone to the end, the next level, the list. With pointer events (`drag`), not by calling the rules. The same few things once more with real hands in `dev/hand.txt`: tap, drag, mouse, keyboard, undo, reload.
3. Quick taps in a row, a long hold, a finger that slides off.
4. Nothing changes in the first 100 ms of a touch (no flash), and a page at rest draws nothing.
5. Less motion: nothing moves by itself.
6. Saving, see `save-progress`.

## Rules
- **A new check has to fail on the fault.** Copy `dist/`, put the fault back in, run it there once.
- `const` and `window.x` are gone after a reload: put what you need in `sessionStorage`.
- Fails in one browser only? First find out whether a player would meet it, or only the test. Compare with a tiny page.
- Wait for a thing, not for a time: `await until(() => ready())`. Checks that slept a fixed time failed when others ran beside them.
- A failure that goes away when repeated is a fault in the check or the game. Find out which.
- Checks don't see ugliness. Look at the pictures too.

Several pictures on one sheet: `npx game-sheet sheet.png 640 a.png b.png`. One picture by hand. The folder has to exist. Runs side by side need ports of their own (Chrome takes the port plus 1000) and folders of their own (the pictures have the same names):

    mkdir -p .out/phone && BROWSER=firefox INJECT=node_modules/@coven/testing/steps.js,dev/help.js npx game-shot dist/index.html .out/phone 12100 390x844 2 < steps.txt

## Speed
`game-speed` reads `dev/speed.json` (the first lines of `packages/testing/speed.mjs` explain every word) and runs alone, after the other checks. A new game has one for the example it starts as: set it up anew for the real game.
1. `before` writes the heaviest save there can be, `ready` says when one can play. List each room and each big movement as an action, and in `rounds` everything that opens and closes.
2. Run it with limits left out: it prints what it measured. Set each limit about a third above that, so that ordinary change passes and a real step back doesn't.
3. Break something on purpose, such as a picture twice as large, and see it fail.
4. A limit that is broken later: find out why first. Raise it only for something that is worth it to the player, and say so in the commit.
It is a phone made up on a computer (`phone.mjs`), equally fast on every computer. It shows that a game got slower, not how it feels on a certain phone.
