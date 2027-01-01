import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const make = (count) => {
  const window = {};
  new Function("window", readFileSync(new URL("done.js", import.meta.url), "utf8"))(window);
  return window.Done({ count });
};

test("finished levels, in order and once each", () => {
  const m = make(5);
  m.add(4);
  m.add(2);
  m.add(4);
  assert.deepEqual(m.list, [2, 4]);
  assert.ok(m.has(4) && !m.has(3) && !m.all);
  m.list.push(9);
  assert.deepEqual(m.list, [2, 4]);
});

test("the next open one, going round, and itself when nothing is left", () => {
  const m = make(4);
  m.add(3);
  assert.equal(m.later(2), 4);
  m.add(4);
  assert.equal(m.later(4), 1);
  assert.equal(m.later(3), 1);
  m.add(1);
  assert.equal(m.later(1), 2);
  m.add(2);
  assert.equal(m.later(2), 2);
  assert.ok(m.all);
});

test("two devices end up with both lists, and only the one that knows more has to say so", () => {
  const a = make(9);
  a.add(1);
  a.add(5);
  assert.equal(a.join([1, 2]), true);
  assert.deepEqual(a.list, [1, 2, 5]);
  assert.equal(a.join([1, 2, 5, 6]), false);
  assert.deepEqual(a.list, [1, 2, 5, 6]);
  assert.equal(a.join([6, 5, 2, 1]), false);
});

test("which of two got further", () => {
  const m = make(9);
  assert.ok(m.further([1, 2], [1]) > 0);
  assert.ok(m.further([1], [1, 2]) < 0);
  assert.equal(m.further([2, 1], [1, 2]), 0);
  assert.ok(m.further([3], [1, 2]) > 0 && m.further([1, 2], [3]) > 0);
  assert.equal(m.extra([1, 2, 3], [2]), 2);
});

test("a list that can't be", () => {
  const m = make(3);
  for (const v of [null, "1", [0], [4], [1.5], ["1"]]) assert.equal(m.fair(v), false);
  assert.ok(m.fair([]) && m.fair([1, 3]));
});
