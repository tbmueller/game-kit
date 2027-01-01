// What the build puts in dist/, and what it refuses.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BUILD = join(import.meta.dirname, "build.mjs");

// Builds a little game that has ink and loop installed. mine: more files of its own.
function build(html, dependencies, mine = {}) {
  const folder = mkdtempSync(join(tmpdir(), "build-"));

  const put = (file, text) => {
    mkdirSync(join(folder, file, ".."), { recursive: true });
    writeFileSync(join(folder, file), text);
  };

  put(
    "package.json",
    JSON.stringify({
      name: "@coven/g",
      dependencies: Object.fromEntries(dependencies.map((name) => ["@coven/" + name, "*"])),
    }),
  );
  put("page/index.html", html);
  put("dist/old.js", "left over");
  for (const name of ["ink", "loop"]) {
    put(
      `node_modules/@coven/${name}/package.json`,
      JSON.stringify({ name: "@coven/" + name, version: "1.2.3", page: [name + ".js"] }),
    );
    put(`node_modules/@coven/${name}/${name}.js`, "// " + name);
  }
  for (const [file, text] of Object.entries(mine)) put(file, text);
  const { status, stdout, stderr } = spawnSync("node", [BUILD, folder], { encoding: "utf8" });
  const dist = Object.fromEntries(
    readdirSync(join(folder, "dist")).map((file) => [
      file,
      readFileSync(join(folder, "dist", file), "utf8"),
    ]),
  );
  rmSync(folder, { recursive: true });
  return { status, out: stdout + stderr, dist };
}

const load = (...files) => files.map((file) => `<script src="${file}"></script>`).join("");

test("a game gets the packages it depends on, and nothing old", () => {
  const { status, out, dist } = build(load("ink.js", "https://x.y/z.js"), ["ink"]);
  assert.equal(status, 0, out);
  assert.match(out, /ink 1\.2\.3/);
  assert.deepEqual(Object.keys(dist).sort(), ["index.html", "ink.js"]);
  assert.equal(dist["ink.js"], "// ink");
});

test("loading a package that isn't a dependency stops it", () => {
  const { status, out } = build(load("ink.js", "loop.js"), ["ink"]);
  assert.equal(status, 1);
  assert.match(out, /loads loop\.js/);
});

test("so does a dependency nobody loads", () => {
  const { status, out } = build(load("ink.js"), ["ink", "loop"]);
  assert.equal(status, 1);
  assert.match(out, /doesn't load loop\.js/);
});

test("so does a file of the game with the name of a package's", () => {
  const { status, out } = build(load("ink.js"), ["ink"], { "page/ink.js": "mine" });
  assert.equal(status, 1);
  assert.match(out, /in the way/);
});
