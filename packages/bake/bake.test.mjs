import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const folder = mkdtempSync(join(tmpdir(), "bake-"));
process.on("exit", () => rmSync(folder, { recursive: true, force: true }));
const bake = new URL("bake.mjs", import.meta.url).href;

// Runs a script that begins with the import of spread.
const run = (name, code, ...args) => {
  const script = join(folder, name + ".mjs");
  writeFileSync(script, `import { spread } from ${JSON.stringify(bake)};\n${code}`);
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, ...args]);
    let out = "";
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (data) => {
        out += data;
      });
    child.on("close", (status) => resolve({ status, out }));
  });
};

test("every level once, in order, and the script's own arguments arrive", async () => {
  const { status, out } = await run(
    "order",
    `const all = await spread(import.meta.url, 11, (n) => ({ n, times: process.argv[2] * n, none: null }));
    console.log(JSON.stringify(all));`,
    "5",
  );
  assert.equal(status, 0, out);
  const wanted = Array.from({ length: 11 }, (_, i) => ({
    n: i + 1,
    times: 5 * (i + 1),
    none: null,
  }));
  assert.deepEqual(JSON.parse(out), wanted);
});

test("the work is done in other processes", async () => {
  const { out } = await run(
    "processes",
    `const all = await spread(import.meta.url, 4, () => process.pid);
    console.log(JSON.stringify([all.length, all.includes(process.pid)]));`,
  );
  assert.equal(out, "[4,false]\n");
});

test("an error in one ends it all, and nothing below runs", async () => {
  const { status, out } = await run(
    "error",
    `await spread(import.meta.url, 6, (n) => {
      if (n === 5) throw new Error("no room");
      return n;
    });
    console.log("written");`,
  );
  assert.notEqual(status, 0);
  assert.match(out, /no room/);
  assert.doesNotMatch(out, /^written$/m);
});

test("a second one is refused instead of giving wrong levels", async () => {
  const { status, out } = await run(
    "twice",
    `await spread(import.meta.url, 2, (n) => n);
    await spread(import.meta.url, 2, (n) => n);`,
  );
  assert.notEqual(status, 0);
  assert.match(out, /once in a script/);
});
