import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// As a script outside a package of type "module" gets it, with require.
const folder = mkdtempSync(join(tmpdir(), "pen-"));
process.on("exit", () => rmSync(folder, { recursive: true }));
copyFileSync(new URL("pen.js", import.meta.url), join(folder, "pen.cjs"));
const { S, box, grad, seeded } = createRequire(import.meta.url)(join(folder, "pen.cjs"));

test("the same seed gives the same numbers, from 0 to below 1", () => {
  const [one, other] = [seeded(5), seeded(5)];
  for (let i = 0; i < 50; i++) {
    const value = one();
    assert.equal(value, other());
    assert.ok(value >= 0 && value < 1);
  }
});

test("every shape and gradient has an id of its own", () => {
  const picture = [S(box(0, 0, 9, 9), "#c06080"), S(box(9, 0, 9, 9), "#c06080")];
  picture.push(grad([[0, "#ffffff"]])[1]);
  const ids = [...picture.join("").matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(ids.length >= 5);
  assert.equal(new Set(ids).size, ids.length);
});
