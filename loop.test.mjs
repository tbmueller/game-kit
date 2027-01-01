import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const code = readFileSync(new URL("loop.js", import.meta.url), "utf8");

// A clock and a screen that the test turns by hand, 10 ms at a time.
function makeWorld(options) {
  const world = { time: 0, drawn: 0, loop: null };
  let frames = [];
  let timers = [];
  let timerCount = 0;
  const whenShown = [];
  const document = {
    hidden: false,
    addEventListener: (_, listener) => whenShown.push(listener),
  };
  const page = {
    window: {},
    document,
    performance: { now: () => world.time },
    requestAnimationFrame: (draw) => frames.push(draw),
    setTimeout: (then, ms) => {
      timerCount += 1;
      timers.push({ then, at: world.time + ms, id: timerCount });
      return timerCount;
    },
    clearTimeout: (id) => {
      timers = timers.filter((timer) => timer.id !== id);
    },
  };
  new Function(...Object.keys(page), code)(...Object.values(page));

  const draw = () => {
    world.drawn += 1;
  };
  world.loop = page.window.Loop({ draw, ...options(world) });
  world.hide = (hidden) => {
    document.hidden = hidden;
    for (const listener of whenShown) listener();
  };
  world.run = (ms) => {
    for (const end = world.time + ms; world.time < end;) {
      world.time += 10;
      const due = timers.filter((timer) => timer.at <= world.time);
      timers = timers.filter((timer) => timer.at > world.time);
      for (const timer of due) timer.then();
      const now = frames;
      frames = [];
      for (const frame of now) frame();
    }
  };
  return world;
}

test("it draws once and then sleeps", () => {
  const world = makeWorld(() => ({}));
  world.loop.wake();
  world.loop.wake();
  world.run(1000);
  assert.equal(world.drawn, 1);
});

test("it goes on while something moves, or as long as asked", () => {
  const world = makeWorld((self) => ({ busy: () => self.time < 200 }));
  world.loop.wake();
  world.run(1000);
  assert.equal(world.drawn, 20);
  world.drawn = 0;
  world.loop.wake(0.5);
  world.loop.wake(0.1);
  world.run(1000);
  assert.ok(world.drawn >= 49 && world.drawn <= 51, String(world.drawn));
});

test("the last frame comes after the end, so nothing stays half-way", () => {
  let last = null;
  const world = makeWorld((self) => ({
    busy: () => self.time < 200,
    draw: () => {
      last = self.time;
    },
  }));
  world.loop.wake();
  world.run(500);
  assert.ok(last >= 200);
});

test("an idle page moves now and then", () => {
  const world = makeWorld(() => ({ idle: { every: 1, lasts: 0.1 } }));
  world.loop.wake();
  world.run(500);
  assert.equal(world.drawn, 1);
  world.run(1000);
  assert.ok(world.drawn > 5 && world.drawn < 15, String(world.drawn));
});

test("a hidden page rests, and goes on when it is back", () => {
  const world = makeWorld(() => ({ busy: () => true, idle: { every: 1, lasts: 1 } }));
  world.loop.wake();
  world.run(100);
  world.hide(true);
  world.run(20);
  const before = world.drawn;
  world.run(5000);
  assert.equal(world.drawn, before);
  world.hide(false);
  world.run(100);
  assert.ok(world.drawn > before + 5);
});

test("draw may wake the loop itself, without doubling it", () => {
  const world = makeWorld((self) => ({
    draw: () => {
      self.drawn += 1;
      if (self.time < 100) self.loop.wake();
    },
  }));
  world.loop.wake();
  world.run(500);
  assert.equal(world.drawn, 10);
});
