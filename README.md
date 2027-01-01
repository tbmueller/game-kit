# Game kit
Shared tooling for small browser puzzle games in plain HTML, CSS and JavaScript. No framework, no bundler, no picture files: a typical game is about 100 KB of readable code that draws everything itself.

![The example game: candles to light, with undo, a hint, and a list of levels](pictures/example.webp)

This repo holds what such games have in common, as small packages in an Nx workspace: saving, undo and hints, the list of levels, drawing helpers, making and proving levels, and a test runner that plays the real page in Chrome and Firefox with real touch, mouse and keyboard input. Each game is a repo of its own. It lists the packages it uses in its `package.json`, each at a fixed version, and its build puts exactly those files next to its page.

## Try it
Needs Node 22.

    npm install
    npm run example                           builds the small game in packages/starter

Then open `packages/starter/dist/index.html` in a browser. That is a whole game: `page/logic.js` (rules), `page/art.js` (drawing), `page/game.js` (putting it together), and the packages.

    npm run new -- tea-time "What it is"      the same as a new game of yours, in a repo of its own next to this folder

## Work on it
The tests need Chrome (set `CHROME`, or have `google-chrome`) and Firefox, which the first line fetches on Linux (elsewhere set `FIREFOX`). `pixel` needs Python 3 with numpy and Pillow.

    node packages/testing/firefox.mjs         gets the Firefox the tests use, once
    npm test                                  everything (what hasn't changed comes from the cache)
    npx nx affected -t test                   only what the last changes can have touched
    npm run format                            lay out the code with Prettier
    npm run lint                              look for mistakes with ESLint
    npm run release                           tag and push every package whose version is new
    npm run skills                            let Claude Code use the skills in .claude/skills from every folder

## In a game

    npm install && npm test                   build into dist/ and run its checks
    npx game-update                           which packages have something newer; --take takes it

- **`page/`** in a game is the game itself. **`dist/`** is `page/` plus its packages: that is what goes online and what the checks play. Never edit `dist/`.
- **To use a package:** add it to `dependencies` as `git+https://github.com/tbmueller/game-kit.git#wood-1.0.2`, load its file with a `<script>` line in `index.html`, `npm install`. The build stops if one of these is missing. A page can also just take the file: each one stands alone and says at the top how it is used.
- **To try a change in a game before releasing it:** `npm install --no-save ../game-kit/packages/ink`, then `npm install` to go back.
- `@coven/...` isn't on npm. `.npmrc` here keeps npm from ever looking for it online, and games name the full address.

## Versions
Each package has its own, in **two** places: `package.json` and the top of its `CHANGELOG.md`. **Major** means a game has to change something, **minor** adds, **patch** fixes. A game stays on its version until it takes a newer one, so nothing here can break a finished game. Commit, push, then `npm run release`. The tests fail if a page package changes after its version was released. A drawing package that changes a finished game by accident is a bug: compare pictures when a game updates.

## In the page
Packages that don't know each other. They meet in the game's own `game.js`, nowhere else, and each one's test (`package-alone`) keeps it so. None of them looks for an element by its id: the game hands them over.

| Package | What it does | What the game supplies |
| --- | --- | --- |
| `save` | Keeps progress in the browser and in the player's account, so it follows them between phone and laptop | What a save looks like, and which of two has got further |
| `turns` | Undo, start over, hints, their buttons and Ctrl+Z. A hint from a hopeless position first goes back to the last one that could be won | What a position is, and its own strategy: `next(position)` gives a good move or null |
| `kept` | Keeps the half-done level through a reload, and with `box` also between devices | What to keep, and `fair(position)`: could this really happen? |
| `together` | One game for two friends on two devices, over a server that knows the rules | The rules (`act`), `same`, `steps` (what the friend did), and what to show |
| `done` | Which levels are finished, the next open one, and joining the lists of two devices | How many levels there are |
| `book` | The list of levels in a dialog, opened at the one being played | How a level's button looks, and what happens when it is picked |
| `search` | Finds a way to finish a puzzle: hints, and proof that a level can be done. Also steady random numbers for making levels | The rules: what moves there are, what each does, when it is won |
| `say` | The line that talks to the player: a standing message, and a brief one ("It doesn't fit there.") that goes away by itself | The words, and which of the two it is |
| `loop` | Draws only while something moves, rests when the page is hidden, and can blink now and then | `draw()`, and `busy()`: is anything moving? |

## Drawing
| Package | For |
| --- | --- |
| `pen` | Shaded, outlined shapes as SVG text: rich things that hold still, like the furniture of a room |
| `ink` | The small words of canvas drawing: a stamp drawn once, fill and outline, paint inside a shape, fur, a smooth stroke, steady randomness, a color between two, a canvas as large and sharp as the screen |
| `wood` | Wood grain from noise, in seven kinds |
| `squares` | The round-cornered outline of a shape made of squares |
| `marks` | Small signs that say the same as a color, for people who can't tell the colors apart |
| `pixel` | Hard-pixel painting in Python: ramps with speckled seams, folds, pleats, hair |

What a thing looks like (a moth, a cat, a doll) stays in its game's `art.js`. What it is drawn with goes here.

A preview that appears while a finger is down (what would this move do?) has to wait about 0.2 s and fade in. Switched on at once, every quick tap makes the whole picture flash.

## Testing (`testing`)
| File | What it does |
| --- | --- |
| `game-checks` | Runs everything in `dev/checks.json` side by side, every page **in Chrome and in Firefox**. `BROWSERS=firefox npm test` for one of them. A check that never started, or a browser that is missing, counts as failed |
| `game-speed` | Is the game still light and quick on a phone? Measures `dist/` in a Chrome with a slower processor and connection and fails when something is over its limit in `dev/speed.json`. Run it after `game-checks`, never beside it: `"test": "game-checks && game-speed"`. The phone is `phone.mjs`, for other scripts too |
| `game-firefox` | Gets today's Firefox from Mozilla for the checks, into `~/.cache/game-kit`. Once on every computer, and again for a newer one |
| `game-shot` | Plays the page from a list of steps, and takes pictures. `BROWSER=firefox` for Firefox. Steps with `@finger`, `@mouse` and `@keys` are real input through the browser |
| `game-sheet` | Puts pictures side by side on one sheet: `npx game-sheet out.png 640 a.png b.png` |
| `browser.mjs` | The same few words for both browsers, for a game's own script |
| `steps.js` | Short words for steps: `press("undo")`, `drag(el, points)`, `key(el, "ArrowLeft", 3)`, `wait(300)`, `until(() => ...)`. For the layout: `outside("button")`, `small("button")`, `crowded("button")` name what is wrong; `squint()` blurs the page. For a game with the usual ids: `S(5)`, `still()`, `say()`, `same(a, b)`, and `look()`, a number for the picture |
| `film.js` | Looks at every frame of an animation: is anything missing, does anything jump or swell |
| `account.js` | A stand-in for the Claude account |
| `pretend.js` (in `together`) | A made-up server with friends on it, deciding with the game's own rules |

## Making levels
`bake` spreads the work over several processors: `const all = await spread(import.meta.url, 60, (n) => best(n))`. The file comes out the same on every computer as long as `best(n)` hangs on `n` alone. `search` has the steady random numbers (`Search.random(seed)`) and proves that a level can be done. Both go under `devDependencies`, unless the page uses `search` for hints.

## Making a good game
- Keep three things apart: `logic.js` (rules, no drawing, runs in Node), `art.js` (drawing, no rules), `game.js` (input, and putting it together). Then rules can be tested on thousands of games in seconds.
- Prove that every level can be finished under the real rules, that wild play never breaks one, and that hints alone finish from any muddle.
- Look at every picture before showing it: 390x844, 360x600, 740x360, 1440x900. Then look again with `squint()`: neighbors of one color melt together (a cream collar under a cream face becomes a double chin).
- The rules decide at once, and the animation only shows what they decided. Then speed and frame rate can't change a game.
- In `draw()`, first settle what has arrived, then draw. The other way round, a thing is gone for one frame. Pictures don't show that; `film.js` does.
- End a movement in the shape the resting picture has (size, tilt, fatness), or it pops.
- To judge a redrawing, mix old and new on one sheet, and ask someone who doesn't know which is which.
- Try every new check on a version that has the fault. It has to fail there.
- No minifier. Measured on 2026-12-27: it would save about 6 KiB of 30 per game, gzipped, and cost readable errors. Shrink pictures first.
- A game is plain files, so any web server will do. As a claude.ai artifact it can also save to the player's account: create it from `dist/`, then declare the capabilities `{ db: {}, user: {} }`. If it exists already, declare first.
- The same for every game: no ads, no timers, nothing to buy. Unlimited undo and hints. Never color alone: every color has a mark too. 44 px targets, a way to play by keyboard, and no motion under `prefers-reduced-motion`.

## Lettering
No font files are in here. The example uses what the computer has; a game can load its lettering from Google Fonts.

## For agents
`AGENTS.md` has the short version of all this, and `.claude/skills/` has step-by-step guides: a new game, its art, its levels, its checks, saving, sharing code, putting it online. They are plain Markdown and useful without an agent too.

## Licence
MIT, see `LICENSE`. A game made with `npm run new` gets no licence: that is its owner's choice.
