import test from "node:test";
import assert from "node:assert/strict";
import "./ink.js";

const { fit, mix, seeded, stops } = globalThis.Ink;

test("the same seed gives the same numbers, from 0 to below 1", () => {
  const [one, other] = [seeded(5), seeded(5)];
  for (let i = 0; i < 50; i++) {
    const value = one();
    assert.equal(value, other());
    assert.ok(value >= 0 && value < 1);
  }
});

test("a color between two", () => {
  assert.equal(mix("#000000", "#ffffff", 0), "#000000");
  assert.equal(mix("#000000", "#ffffff", 1), "#ffffff");
  assert.equal(mix("#002040", "#0a4060", 0.5), "#053050");
});

test("the colors of a gradient, in their places", () => {
  const added = [];
  const gradient = { addColorStop: (...stop) => added.push(stop) };
  const colors = [
    [0, "#000000"],
    [0.4, "#ffffff"],
  ];
  assert.equal(stops(gradient, colors), gradient);
  assert.deepEqual(added, colors);
});

test("a canvas as large as the window, and only touched when that has changed", () => {
  const setWindow = (innerWidth, innerHeight, devicePixelRatio) =>
    Object.assign(globalThis, { innerWidth, innerHeight, devicePixelRatio });
  let changes = 0;
  const canvas = {
    size: [0, 0],
    get width() {
      return this.size[0];
    },
    set width(value) {
      this.size[0] = value;
      changes += 1;
    },
    get height() {
      return this.size[1];
    },
    set height(value) {
      this.size[1] = value;
    },
  };

  setWindow(391, 844, 1.5);
  assert.equal(fit(canvas), 1.5);
  assert.deepEqual(canvas.size, [587, 1266]);
  fit(canvas);
  assert.equal(changes, 1);

  setWindow(390, 844, 3);
  assert.equal(fit(canvas), 2);
  assert.equal(canvas.width, 780);
  assert.equal(fit(canvas, 3), 3);
  assert.equal(canvas.width, 1170);
});
