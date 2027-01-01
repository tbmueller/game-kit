import test from "node:test";
import assert from "node:assert/strict";
import "./search.js";

const { way, random, shuffle } = globalThis.Search;

// Jugs of 3 and 5: fill one, pour it into the other, or pour it out, until one holds the goal.
const SIZES = [3, 5];
const jugs = (goal) => ({
  start: [0, 0],
  won: (jugs) => jugs.includes(goal),
  moves: () => ["fill 0", "fill 1", "pour 0", "pour 1", "empty 0", "empty 1"],
  key: String,
  step(jugs, move) {
    const [what, name] = move.split(" ");
    const jug = Number(name);
    const other = 1 - jug;
    const after = [...jugs];
    if (what === "fill") after[jug] = SIZES[jug];
    if (what === "empty") after[jug] = 0;
    if (what === "pour") {
      const amount = Math.min(jugs[jug], SIZES[other] - jugs[other]);
      after[jug] -= amount;
      after[other] += amount;
    }
    return after;
  },
});

test("it finds a way that really ends there", () => {
  const puzzle = jugs(4);
  const moves = way(puzzle);
  assert.ok(moves.length >= 6);
  assert.ok(puzzle.won(moves.reduce(puzzle.step, puzzle.start)));
});

test("null when there is surely none, undefined when it gave up", () => {
  assert.equal(way(jugs(7)), null);
  assert.equal(way({ ...jugs(4), budget: 2 }), undefined);
});

test("already there: nothing to do", () => assert.deepEqual(way(jugs(0)), []));
test("a move that isn't allowed is passed over", () => {
  const puzzle = jugs(4);
  const step = (jugs, move) => (move.startsWith("fill") ? null : puzzle.step(jugs, move));
  assert.equal(way({ ...puzzle, step }), null);
});

test("a cost makes it look at less", () => {
  let steps = 0;
  const puzzle = {
    start: 0,
    won: (number) => number === 40,
    moves: () => [1, -1, 2, -2],
    step: (number, move) => {
      steps += 1;
      return number + move;
    },
    key: String,
  };

  way(puzzle);
  const without = steps;
  steps = 0;
  way({ ...puzzle, cost: (number) => Math.abs(40 - number) });
  assert.ok(steps * 2 < without, `${steps} ${without}`);
});

test("the same seed gives the same numbers and the same order", () => {
  const [one, other] = [random(7), random(7)];
  for (let i = 0; i < 50; i++) {
    const value = one();
    assert.equal(value, other());
    assert.ok(value >= 0 && value < 1);
  }
  assert.deepEqual(shuffle([..."abcdef"], random(3)), shuffle([..."abcdef"], random(3)));
  assert.deepEqual(shuffle([..."abcdef"], random(3)).sort(), [..."abcdef"]);
});
