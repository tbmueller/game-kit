import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const world = (box = new Map(), more = {}) => {
  const window = { Game: { friends: async () => {} } };
  new Function(
    "window",
    "sessionStorage",
    readFileSync(new URL("pretend.js", import.meta.url), "utf8"),
  )(window, { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) });
  return {
    window,
    box,
    P: window.Pretend({
      friends: { w: "Wren", b: "Birch" },
      begin: (f, n) => (n ? { pic: "g" + n, p: { sum: n } } : null),
      act: (f, who, a) => (a > 0 ? { sum: f.p.sum + a } : null),
      ...more,
    }),
  };
};

const arcade = async (w) => {
  await w.P.pretend();
  return (await w.window.claude.use("friends")).together;
};

test("a game with a friend: begun, played by both, and what is new", async () => {
  const w = world();
  const t = await arcade(w);
  assert.equal((await t.see("w")).pic, null);
  let v = await t.begin("w", 5);
  assert.deepEqual([v.pic, v.p.sum, v.me], ["g5", 5, "a"]);
  v = await t.play("w", "g5", [2, -1]);
  assert.equal(v.p.sum, 7);
  assert.equal(v.news, 0);
  assert.deepEqual(await t.see("w", v.rev), { same: true });
  w.P.put("w", "b", [1]);
  v = await t.see("w", v.rev);
  assert.deepEqual([v.p.sum, v.news], [8, 1]);
  await t.seen("w");
  assert.equal((await t.see("w")).news, 0);
  assert.equal(w.P.knobs.sent, 2);
});

test("acts for a game that is over change nothing, and an act the rules refuse is no news", async () => {
  const w = world();
  const t = await arcade(w);
  w.P.begun("w", 5);
  const rev = w.P.theirs("w").rev;
  await t.play("w", "g4", [2]);
  w.P.put("w", "b", [-3]);
  assert.deepEqual([w.P.theirs("w").p.sum, w.P.theirs("w").news, w.P.theirs("w").rev], [5, 0, rev]);
  assert.equal((await t.begin("w")).p.sum, 5);
});

test("no answer, no friend, and a reload", async () => {
  const w = world();
  const t = await arcade(w);
  w.P.begun("w", 5);
  w.P.lose("b");
  assert.deepEqual(await t.see("b"), { none: true });
  assert.deepEqual(await t.begin("b", 1), { none: true });
  const later = world(w.box);
  assert.equal(later.P.theirs("w").p.sum, 5);
  assert.equal((await (await arcade(later)).list()).friends.length, 1);
  w.P.knobs.down = true;
  await assert.rejects(t.list());
});

test("what the list says, and what is noted after a change", async () => {
  const w = world(undefined, {
    row: (f) => ({ sum: f.p?.sum || 0 }),
    moved: (f) => {
      if (f.p.sum > 6) f.lit.push(f.pic);
    },
    news: (a, b) => b.sum - a.sum,
  });

  const t = await arcade(w);
  w.P.begun("w", 5);
  w.P.put("w", "b", [3]);
  const [f] = (await t.list()).friends;
  assert.deepEqual([f.sum, f.lit, f.news], [8, ["g5"], 3]);
});
