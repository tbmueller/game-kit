import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const code = readFileSync(new URL("kept.js", import.meta.url), "utf8");

const make = (options, localStorage) => {
  const window = {};
  new Function("window", "localStorage", code)(window, localStorage);
  return window.Kept(options);
};

const makeStorage = () => {
  const items = new Map();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, text) => items.set(key, text),
    removeItem: (key) => items.delete(key),
  };
};

test("the half-done level comes back, until it is over", () => {
  const kept = make({ key: "t", fair: ({ n }) => n === 2 }, makeStorage());
  assert.equal(kept.get(), null);
  kept.put({ n: 2, b: [1] });
  assert.deepEqual(kept.get(), { n: 2, b: [1] });
  kept.put(null);
  assert.equal(kept.get(), null);
});

test("a position that can't be, junk and a broken check all count as none", () => {
  const storage = makeStorage();
  const kept = make({ key: "t", fair: ({ b }) => b.length === 1 }, storage);
  kept.put({ b: [1, 2] });
  assert.equal(kept.get(), null);
  kept.put({});
  assert.equal(kept.get(), null);
  storage.setItem("t", "{oh");
  assert.equal(kept.get(), null);
});

test("a browser that keeps nothing doesn't stop the game", () => {
  const refuse = () => {
    throw new Error("no");
  };
  const storage = { getItem: refuse, setItem: refuse, removeItem: refuse };
  const kept = make({ key: "t", fair: () => true }, storage);
  kept.put({ a: 1 });
  kept.put(null);
  assert.equal(kept.get(), null);
});

test("the half-done level can live in the progress instead, and writes only what is new", () => {
  let half;
  let sets = 0;
  const kept = make({
    fair: ({ n }) => n === 1,
    box: {
      get: () => half,
      set: (text) => {
        sets += 1;
        half = text;
      },
    },
  });

  assert.equal(kept.get(), null);
  kept.put(null);
  assert.equal(sets, 0);
  kept.put({ n: 1, b: [[1, 2]] });
  kept.put({ n: 1, b: [[1, 2]] });
  assert.equal(sets, 1);
  assert.equal(typeof half, "string");
  assert.deepEqual(kept.get(), { n: 1, b: [[1, 2]] });
  kept.put(null);
  assert.equal(half, null);
});
