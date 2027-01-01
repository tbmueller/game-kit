import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const code = readFileSync(new URL("turns.js", import.meta.url), "utf8");

// A tiny game: add 1, 2 or 3 to reach exactly 10. Past 10 it can't be won.
function game(strategy = (b) => (b.n < 10 ? Math.min(3, 10 - b.n) : null)) {
  const g = { b: { n: 0 }, log: [], keys: [], shown: null };
  const window = {};
  const document = { addEventListener: (_, f) => g.keys.push(f) };
  new Function("window", "document", code)(window, document);
  g.turns = window.Turns({
    get: () => g.b,
    set: (b) => {
      g.b = b;
    },
    changed: (how) => g.log.push(how),
    hint: {
      next: strategy,
      show: (move, back) => {
        g.shown = move;
        g.log.push(move === null ? "hide" : `show ${move} back ${back}`);
      },
    },
  });
  g.add = (k) => {
    g.turns.mark();
    g.b.n += k;
  };
  return g;
}

test("undo goes back one step at a time, then stops", () => {
  const g = game();
  g.add(1);
  g.add(2);
  assert.equal(g.turns.undo(), true);
  assert.equal(g.b.n, 1);
  g.turns.undo();
  assert.equal(g.b.n, 0);
  assert.equal(g.turns.undo(), false);
});

test("a kept position isn't changed by later play", () => {
  const g = game();
  g.turns.mark();
  g.b.n = 5;
  assert.equal(g.turns.past[0].n, 0);
});

test("start over can be undone, and does nothing at the start", () => {
  const g = game();
  assert.equal(g.turns.again({ n: 0 }), false);
  g.add(3);
  assert.equal(g.turns.again({ n: 0 }), true);
  assert.equal(g.b.n, 0);
  g.turns.undo();
  assert.equal(g.b.n, 3);
});

test("a hint comes from the game's strategy, and a move hides it", () => {
  const g = game();
  g.add(2);
  assert.equal(g.turns.ask(), true);
  assert.equal(g.shown, 3);
  g.add(3);
  assert.deepEqual(g.log, ["show 3 back 0", "hide"]);
  assert.equal(g.shown, null);
});

test("a hint from a lost position goes back to the last one that could be won", () => {
  const g = game();
  g.add(3);
  g.add(3);
  g.add(3);
  g.add(3);
  g.add(1);
  assert.equal(g.b.n, 13);
  g.turns.ask();
  assert.equal(g.b.n, 9);
  assert.deepEqual(g.log, ["back", "show 1 back 2"]);
  assert.equal(g.turns.past.length, 3);
});

test("no way at all: it says so and changes nothing", () => {
  const g = game(() => null);
  g.add(1);
  assert.equal(g.turns.ask(), false);
  assert.equal(g.b.n, 1);
});

test("a hint of 0 is still a hint", () => {
  const g = game(() => 0);
  assert.equal(g.turns.ask(), true);
  assert.equal(g.shown, 0);
});

test("hints alone win", () => {
  const g = game();
  for (let i = 0; i < 20 && g.b.n < 10; i++) {
    g.turns.ask();
    g.add(g.shown);
  }
  assert.equal(g.b.n, 10);
});

test("undo steps can be kept and brought back", () => {
  const g = game();
  g.add(1);
  g.add(1);
  const kept = JSON.stringify(g.turns.past);
  const h = game();
  h.b = { n: 2 };
  h.turns.load(JSON.parse(kept));
  h.turns.undo();
  assert.equal(h.b.n, 1);
  h.turns.load("junk");
  assert.equal(h.turns.undo(), false);
});

test("buttons and Ctrl+Z", () => {
  const g = game();
  const b = { undo: {}, again: {}, hint: {} };
  g.turns.bind(b, () => ({ n: 0 }));
  assert.equal(b.undo.disabled, true);
  assert.equal(b.again.disabled, true);
  g.add(2);
  g.turns.refresh();
  assert.equal(b.undo.disabled, false);
  assert.equal(b.again.disabled, false);
  let stopped = 0;
  const pressUndo = () =>
    g.keys[0]({
      ctrlKey: true,
      key: "z",
      preventDefault: () => {
        stopped += 1;
      },
    });
  pressUndo();
  assert.equal(g.b.n, 0);
  pressUndo();
  assert.equal(stopped, 1);
});
