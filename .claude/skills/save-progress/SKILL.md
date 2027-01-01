---
name: save-progress
description: Save a game's progress so it follows the player between phone and laptop, using the save and kept packages and a claude.ai artifact's database. Use when adding saving to a game, changing what is saved, moving an old game to the packages, or when progress was lost or went backwards.
---
# Saving

`save` keeps one small JSON document in the browser and in the player's account. `kept` keeps the half-done level inside it. `page/game.js` of the starter shows both together.

## Decide first
- **The key** (`key: "my-game"`). It can never change, not even if the game gets a new name.
- **The shape**, e.g. `{ n, done: [numbers], half }`. Only add fields later, and let `sane` accept saves without them.
- **`sane(s)`**: checked on everything that is read. Whole numbers, in range, lists of the right things.
- **`further(a, b)`**: above 0 if `a` has got further. Equal means the newer one wins.

## Two devices
- A highest level: `further: (a, b) => a.done - b.done` is enough.
- A **list** of finished levels: two devices can each have something the other lacks. Put them together, never replace. The package `done` does it: `mine.further` for `further`, `mine.fair` in `sane`, and in `adopt(s)`: `const more = mine.join(s.done)`, show `s`, then `if (more) save.change({ done: mine.list })`.
- The half-done level goes in `half` through `box: { get: () => save.state.half, set: (half) => save.change({ half }) }`. Starting another level needs `save.change({ n, half: null })`.
- `adopt` must show `kept.get()` also when the level is the same: the other device may have made a move.
- `busy: () => flying` while a move is being shown, and `save.settle()` when it is over.

## Never
- Never write on load, only when the player did something. A new player writes nothing.
- Never write before the account's own copy has been read. `save` sees to that; don't go around it.
- Never trust `half`: `fair` has to check it against the level as it is now.

## Check (`dev/saving.txt` with `account.js`)
A new player writes nothing. A change arrives in `cloud()`. `elsewhere(...)` that is further is shown. A half-done level goes both ways, and showing it writes nothing back. Different finished levels on both sides end up together. Junk in both places starts a clean game. A failed write (`fail = 1`) is said and tried again.

The page also needs the artifact's capabilities `{ db: {}, user: {} }`, see `go-live`. Without them it saves in this browser only, and says so.
