---
name: share-code
description: Move code that several games need out of a game and into a game-kit package, or change, version and release an existing package, and take the new version in the games. Use when copying code between games, when fixing something in a shared package, or when a game is behind.
---
# Sharing code between games

The kit and the games are separate repos. A game installs a package at a fixed version, so nothing you do in the kit touches a game until that game takes it.

## Does it belong in the kit?
Two games need it now, and it can be said without naming either game. Three similar lines are not a package. The game keeps what a thing looks like and how it is won; the kit gets how it is drawn, undone, saved or tested. Leave the strategy open: `turns` asks the game for the next good move, it knows no rules.

## A new package
1. `packages/<name>/` with `<name>.js`, `package.json` (copy one, set `page`), `CHANGELOG.md` from 1.0.0, and a test.
2. One file, one global name (`window.Name`), handed everything it needs. It knows no other package and looks for no element by id. The first line begins `// From game-kit, packages/<name>.`, the next ones show how it is used, by example.
3. Move the code out of the first game and delete it there. Take pictures before and after: they have to be the same.

## Change one
1. Mend it with a test that fails without the change.
2. The new version goes in `package.json` **and** at the top of `CHANGELOG.md`. Major: a game has to change something, and the changelog says what. Minor: adds. Patch: fixes.
3. Before releasing, try it in a real game: there, `npm install --no-save ../game-kit/packages/<name>`, `npm test`.
4. `npx nx affected -t test`, commit, push, `npm run release`. Never move or reuse a release tag.

## Take it in a game
`npx game-update` lists what is behind. `npx game-update --take`, `npm test`, look at the pictures, commit. For a major version read its changelog first, then `npx game-update --major <name>`. Then `go-live`, if players should have it.

A game that uses a package for the first time: add it to `dependencies`, add its `<script>` line before the code that uses it, `npm install`.
