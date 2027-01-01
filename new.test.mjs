import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const folder = mkdtempSync(join(tmpdir(), "new-"));
process.on("exit", () => rmSync(folder, { recursive: true }));

const make = (...args) =>
  spawnSync("node", [join(import.meta.dirname, "new.mjs"), ...args], {
    encoding: "utf8",
    env: { ...process.env, INTO: folder },
  });
const read = (file) => readFileSync(join(folder, "tea-time", file), "utf8");

const NAMED = ["page/index.html", "page/game.js", "dev/play.txt", "AGENTS.md", "README.md"];

test("a new game gets its own name everywhere, and never lands on one that exists", () => {
  const { status, stderr } = make("tea-time", "Pour the tea");
  assert.equal(status, 0, stderr);

  const made = JSON.parse(read("package.json"));
  assert.equal(made.name, "tea-time");
  assert.equal(made.license, undefined, "the licence of a new game is its owner's choice");
  assert.match(made.dependencies["@coven/save"], /^github:tbmueller\/game-kit#save-\d+\.\d+\.\d+$/);
  assert.match(read("page/game.js"), /KEY = "tea-time"/);
  assert.match(read("page/index.html"), /<title>Tea time/);
  assert.match(read("README.md"), /^# Tea time\nPour the tea\.\n/);
  assert.match(read(".gitignore"), /^dist$/m);
  assert.ok(!existsSync(join(folder, "tea-time/dist")));
  for (const file of NAMED) assert.doesNotMatch(read(file), /my-game|My game|What it is/, file);

  assert.equal(make("tea-time").status, 1);
  assert.equal(make("../x").status, 1);
});

test("it passes its own checks and is within its limits, as it is", () => {
  const game = join(folder, "check-me");
  assert.equal(make("check-me").status, 0);
  symlinkSync(join(import.meta.dirname, "../../node_modules"), join(game, "node_modules"));
  const { status, stdout } = spawnSync("npm", ["test"], { cwd: game, encoding: "utf8" });
  assert.equal(status, 0, stdout);
  assert.match(stdout, /checks in \d+ s, 0 failed/);
  assert.match(stdout, /limits in \d+ s, 0 broken/);
});
