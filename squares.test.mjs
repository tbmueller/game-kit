import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const window = {};
new Function("window", readFileSync(new URL("squares.js", import.meta.url), "utf8"))(window);
const { loops } = window.Squares;

const cornersOf = (picture) => {
  const cells = picture.flatMap((row, y) =>
    [...row].flatMap((square, x) => (square === "#" ? [[x, y]] : [])),
  );
  return loops(cells).map((loop) => loop.length);
};

test("the outline goes round, with corners only where it turns", () => {
  assert.deepEqual(cornersOf(["##"]), [4]);
  assert.deepEqual(cornersOf(["##", "#."]), [6]);
});

test("a hole comes out too", () => {
  assert.deepEqual(cornersOf(["###", "#.#", "###"]), [4, 4]);
});

test("squares that touch at a corner only are apart", () => {
  assert.deepEqual(cornersOf(["#.", ".#"]), [4, 4]);
});
