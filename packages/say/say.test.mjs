import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const code = readFileSync(new URL("say.js", import.meta.url), "utf8");
mock.timers.enable({ apis: ["setTimeout"] });

const make = (opts) => {
  const names = new Set();
  const window = {};

  const el = {
    writes: 0,
    t: "",
    get textContent() {
      return this.t;
    },
    set textContent(v) {
      this.t = v;
      this.writes++;
    },
    classList: { add: (k) => names.add(k), remove: (k) => names.delete(k) },
  };

  new Function("window", code)(window);
  return { say: window.Say(el, opts), el, names };
};

test("a brief message gives way to the standing one", () => {
  const { say, el } = make();
  say("Room for 5.");
  say.brief("It doesn't fit.");
  assert.equal(el.t, "It doesn't fit.");
  mock.timers.tick(2900);
  assert.equal(el.t, "It doesn't fit.");
  mock.timers.tick(200);
  assert.equal(el.t, "Room for 5.");
});

test("the next standing message ends it at once, and it doesn't come back", () => {
  const { say, el } = make();
  say.brief("No.");
  say("Room for 4.");
  assert.equal(el.t, "Room for 4.");
  mock.timers.tick(9000);
  assert.equal(el.t, "Room for 4.");
});

test("the same one again starts its time again", () => {
  const { say, el } = make();
  say.brief("No.");
  mock.timers.tick(2000);
  say.brief("No.");
  mock.timers.tick(2000);
  assert.equal(el.t, "No.");
  mock.timers.tick(1100);
  assert.equal(el.t, "");
});

test("two in a row: only the standing one comes back", () => {
  const { say, el } = make();
  say("A");
  say.brief("B");
  mock.timers.tick(100);
  say.brief("C");
  mock.timers.tick(3100);
  assert.equal(el.t, "A");
});

test("the class goes with its message and comes back with it", () => {
  const { say, names } = make();
  say("Done", "won");
  assert.deepEqual([...names], ["won"]);
  say.brief("No.");
  assert.equal(names.size, 0);
  mock.timers.tick(3100);
  assert.deepEqual([...names], ["won"]);
  say("");
  assert.equal(names.size, 0);
});

test("a long one stays longer, and the time can be set", () => {
  const { say, el } = make({ lasts: 500 });
  say.brief("x".repeat(100));
  mock.timers.tick(6900);
  assert.equal(el.t.length, 100);
  mock.timers.tick(200);
  assert.equal(el.t, "");
  say.brief("No.");
  mock.timers.tick(600);
  assert.equal(el.t, "");
});

test("nothing is written twice, so nothing is read out twice", () => {
  const { say, el } = make();
  say("A");
  say("A");
  assert.equal(el.writes, 1);
});
