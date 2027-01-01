---
name: make-levels
description: Generate, prove and order the levels of a puzzle game, so that each can be finished, hints always work and it gets harder at a good pace. Use when writing dev/bake or a solver, or when levels are too easy, too hard or impossible.
---
# Levels

## Make
- `dev/make.mjs` makes one level from a seed, `dev/bake.mjs` makes many for each place, keeps the best and writes `page/levels.js`. The same command always gives the same file. Use `spread` from the package `bake` to run it over several processors, and `Search.random(seed)` for chance: don't write either again.
- Build backwards where you can: put pieces on in an order that can be undone, so that every level is solvable by birth. Otherwise a solver has to prove it, and the winning order is kept with the level.
- A `PLAN` table says for each place: size, how many to try, how hard to choose, and settings. Plain text levels, a few dozen bytes each.

## How hard
- Measure what a person feels, not the number of pieces: how often always taking the obvious move gets stuck, how often you have to guess, how many rounds must come off before the last piece is free, how few moves are open at first.
- Let made-up players play: one random, one careless, one careful. The share that wins is the difficulty.
- One new idea at a time, and the first level with it is easy. Every fifth level is a rest. Level 1 can hardly be done wrong.
- Print one line for each level and read the whole table. Then play the first ten and the last three yourself, by looking at them.

## Prove (`dev/rules.mjs` or `dev/check.mjs`, on **all** levels)
1. Reading and writing a level gives the same text. No two pieces overlap.
2. Every level can be finished under the real rules of `page/logic.js`.
3. Hints alone finish it, from the start and from any muddle made by random moves. If a position is lost, the hint goes back to the last one that wasn't (`turns` does that when `next` gives null).
4. Thousands of wild moves never break a rule: nothing vanishes, doubles or passes through.

Split it in ranges (`dev/check.mjs 1 60`, `61 120`) so that the parts run side by side, about a minute at most.

## Once people have played
Progress is saved by number or id. Adding levels at the end is safe. Changing the plan, a seed or the generator changes levels they have done: ask first, and say so in `AGENTS.md`.

If no move can ever hurt (sliding can be taken back, and what leaves only makes room), say so in `logic.js` and test it: then nobody can get stuck. The hint still has to answer after a hundred wild moves. If the search gives up there, lead back toward the start, from where the way is known.

If a generator finds nothing for a place, print what it does make before loosening a limit. More than once the cause was a mistake in the generator, not a limit that was too strict.
