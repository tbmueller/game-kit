// game-update against a little kit in a git repo of its own: what it takes has to be what is in
// node_modules afterwards
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = mkdtempSync(join(tmpdir(), "update-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));
const kit = join(root, "kit");
const game = join(root, "game");
mkdirSync(kit);
mkdirSync(game);
const UPDATE = join(import.meta.dirname, "update.mjs");

const SOMEBODY = {
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};
const run = (cwd, command, ...args) => {
  const env = { ...process.env, ...SOMEBODY };
  const { status, stdout, stderr } = spawnSync(command, args, { cwd, encoding: "utf8", env });
  assert.equal(status, 0, stdout + stderr);
  return stdout;
};
const update = (...args) => run(game, "node", UPDATE, ...args);

const readJson = (file) => JSON.parse(readFileSync(join(game, file), "utf8"));
const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value));

const release = (version) => {
  writeJson(join(kit, "package.json"), { name: "@coven/thing", version });
  run(kit, "git", "add", "-A");
  run(kit, "git", "commit", "-qm", version);
  run(kit, "git", "tag", "thing-" + version);
};

// what is installed, and what package.json asks for
const inUse = () => [
  readJson("node_modules/@coven/thing/package.json").version,
  readJson("package.json").devDependencies["@coven/thing"].split("#")[1],
];

test("takes minor versions with --take, a major one only with --major, and installs them", () => {
  run(kit, "git", "init", "-q");
  release("1.0.0");
  const devDependencies = { "@coven/thing": `git+file://${kit}#thing-1.0.0` };
  writeJson(join(game, "package.json"), { name: "game", version: "1.0.0", devDependencies });
  run(game, "npm", "install", "--no-audit", "--no-fund");
  assert.deepEqual(inUse(), ["1.0.0", "thing-1.0.0"]);

  release("1.1.0");
  release("2.0.0");
  assert.match(update(), /newest is 2\.0\.0 \(major/);
  assert.deepEqual(inUse(), ["1.0.0", "thing-1.0.0"]);
  update("--take");
  assert.deepEqual(inUse(), ["1.1.0", "thing-1.1.0"]);
  update("--major", "thing");
  assert.deepEqual(inUse(), ["2.0.0", "thing-2.0.0"]);
  assert.equal(readJson("package.json").dependencies, undefined);
});

// with a git that only writes down what it was asked, as this test has no network
test("knows a package by the short address npm writes, github:owner/repo#tag", () => {
  const folder = join(root, "short");
  const bin = join(folder, "bin");
  mkdirSync(bin, { recursive: true });
  const fakeGit = [
    "#!/bin/sh",
    `echo "$@" > ${folder}/asked`,
    "printf 'x\\trefs/tags/thing-1.0.0\\nx\\trefs/tags/thing-1.1.0\\n'",
  ];
  writeFileSync(join(bin, "git"), fakeGit.join("\n") + "\n", { mode: 0o755 });
  const devDependencies = { "@coven/thing": "github:someone/kit#thing-1.0.0" };
  writeJson(join(folder, "package.json"), { devDependencies });

  const { stdout } = spawnSync("node", [UPDATE], {
    cwd: folder,
    encoding: "utf8",
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
  });
  assert.match(stdout, /thing: has 1\.0\.0, newest is 1\.1\.0/);
  assert.match(stdout, /1 packages/);
  const asked = readFileSync(join(folder, "asked"), "utf8");
  assert.match(asked, /https:\/\/github\.com\/someone\/kit\.git/);
});
