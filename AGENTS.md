# My game: notes for agents
What it is. A small browser game in plain HTML, CSS and JavaScript, with no framework and no bundler. `README.md` has the details.

## Commands
    npm install          also gets the shared packages, from github.com/tbmueller/game-kit
    npm run build        page/ plus the packages it uses, into dist/
    npm test             build, then every check in Chrome and in Firefox (needs python3; Chrome: set CHROME, or have google-chrome; Firefox: `npx game-firefox` gets it once). `BROWSERS=firefox npm test` for one of them
    npx game-speed       only the last part of npm test: is it still light and quick on a phone? Limits in `dev/speed.json`
    npm run format       lays out the code with Prettier
    npx game-update      which shared packages have something newer; --take takes it

## Where things are
- `page/logic.js` rules, with no drawing, so they run in Node; `page/art.js` drawings, with no rules; `page/game.js` input, saving and putting it together.
- `dev/` checks, level makers and pages that show the drawings. Nothing in it goes online.
- `dist/` is made by the build. Never edit it, never commit it.
- Shared packages used on the page: `save`, `turns`, `kept`, `done`, `book`, `loop`, `say`, `ink`. Read them in `node_modules/@coven/`, but change them in game-kit, release them there, and then run `npx game-update --take` here.

## Don't break
- **Players' saves.** Keep the save key `my-game`.
- Write here what must stay as it is once people have played, such as the order of the levels.
- No ads, no timers, nothing to buy. Hints are unlimited. Never tell things apart by color alone, keep touch targets at 44 px or more, keep it playable by keyboard, and hold still under `prefers-reduced-motion`.

## Before you say it is done
1. `npm test` passes in both browsers, and within the limits of `dev/speed.json`. When the example is replaced, set the limits anew: about a third above what `game-speed` measures, with nothing else running. `dev/hand.txt` (or `dev/play.mjs`) plays with a real finger, mouse and keys: add to it when there is a new thing to touch. A new check has to fail on the fault it is meant to catch.
2. Look at every picture you changed, at 390x844, 360x600, 740x360 and 1440x900. Show new art to whoever the game is for before building on it.
3. It isn't online yet. When it is playable: make a private claude.ai artifact from `dist/`, then declare the capabilities `{ db: {}, user: {} }`, and note its address outside the repo.
