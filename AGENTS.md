# Game kit: notes for agents
The tooling that small browser games share, as packages in an Nx workspace. **The games are not in here and don't belong in here:** each is a repo of its own that installs fixed versions of these packages. `README.md` has the details, and what has been learned about making a good game.

## Commands
    npm install
    npx nx affected -t test          what your change can have touched
    npm test                         everything
    npm run new -- my-game "What"    a new game next to this folder, in a repo of its own
    npm run format                   lay out the code with Prettier; `npx prettier --check .` has to be quiet
    npm run lint                     ESLint, has to be quiet too. For Python: `uvx ruff check` and `uvx ruff format`
    npm run release                  tag and push the packages whose version is new. Commit and push first

## Packages
- On the page, one file and one global name each: `save` `turns` `kept` `done` `together` `book` `loop` `say` `search` (playing), `pen` `ink` `wood` `squares` `marks` (drawing).
- `pixel`: painting in Python. `testing`: `game-checks`, `game-speed`, `game-shot` and `game-sheet`. `bake`: making levels over several processors. `build`: `game-build`, `game-update`, and `prettier.json`, the layout all games share. `starter`: what a new game begins as.

## Skills
In `.claude/skills/`, plain Markdown that any agent can read:
- `new-game`: from an idea or an ad to a page to play. Start here.
- `game-art`, `make-levels`, `game-checks`, `save-progress`: the parts of that.
- `share-code`: move something into a package, release it, take it in a game.
- `go-live`: put a game online or update it.

`npm run skills` makes them available from every folder on this computer, so also in the games' own repos. When you learn something that the next game needs, put it in the skill it belongs to, not only in that game.

## Rules
- Page packages know nothing of each other and never look for an element by its id; the game hands them over. `package-alone` checks this. Don't make one depend on another.
- Nothing about one certain game goes in here. What a moth looks like is the game's, how to stamp a sprite is the kit's.
- Names say what a thing is, a function does one thing, a comment says why. Options, exports and files that no game uses go away: look in every game first.
- Before writing something general in a game, look whether it exists here. If two games need it, make it a package.
- Every change to a package needs a new version in its `package.json` and at the top of its `CHANGELOG.md`: major if a game has to change something, minor if it adds, patch if it fixes. Never move a release tag, games are pinned to it.
- Never change what `save` writes or where. Real progress hangs on it.
- After a release, take it in one game first (`npx game-update --take`, `npm test`, look at the pictures).
- The tests drive real Chrome (set CHROME, or have google-chrome) and real Firefox (`node packages/testing/firefox.mjs` gets it once) and pick free ports, so several can run at once. Whatever works in one browser only is not done.
- `@coven/...` isn't on npm. Never publish it there or install that name from there.
