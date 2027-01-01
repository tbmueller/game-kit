import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const code = (f) => readFileSync(new URL(f, import.meta.url), "utf8");

function film() {
  const window = {
    requestAnimationFrame: (f) => {
      window.next = f;
    },
  };

  new Function("window", code("film.js"))(window);
  return window;
}

test("the film sees a thing that is gone for one frame, jumps, or swells", () => {
  const f = film().film;
  const at = (x, size = 1) => ({ x, y: 0, size });

  const fine = f.steady([
    [at(0), at(100)],
    [at(5), at(100)],
    [at(10), at(100)],
  ]);

  assert.deepEqual([fine.few, fine.many, fine.hop, fine.grow], [2, 2, 5, 0]);
  const gone = f.steady([[at(0), at(100)], [at(100)], [at(10), at(100)]]);
  assert.ok(gone.few < gone.many);
  assert.equal(f.steady([[at(0)], [at(60)]]).hop, 60);
  assert.equal(f.steady([[at(0)], [at(0, 1.5)]]).grow, 0.5);
});

test("the film records what is drawn, and puts everything back", () => {
  const w = film();
  const Art = { moth: (x) => x * 2 };
  const real = Art.moth;
  const ask = w.requestAnimationFrame;
  w.film.spy(Art, "moth", (x) => (x < 0 ? null : { x, y: 0 }));
  w.film.start();
  for (const x of [1, 2]) {
    w.requestAnimationFrame(() => {
      assert.equal(Art.moth(x), x * 2);
      Art.moth(-1);
    });
    w.next(0);
  }
  const r = w.film.stop();
  assert.deepEqual([r.frames.length, r.few, r.many, r.hop], [2, 1, 1, 1]);
  assert.equal(Art.moth, real);
  assert.equal(w.requestAnimationFrame, ask);
});
