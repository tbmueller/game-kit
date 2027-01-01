#!/usr/bin/env node
// From game-kit, packages/testing. For a package that a page loads: does it stand alone? It loads
// with nothing else there, adds one name, mentions no other package's name, looks for no element by
// itself, and its version, changelog and tag agree.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import vm from "node:vm";

const read = (file) => readFileSync(file, "utf8");
const readPackage = (folder) => {
  const file = join(folder, "package.json");
  return existsSync(file) ? JSON.parse(read(file)) : null;
};
const globalName = (name) => name[0].toUpperCase() + name.slice(1);

const me = readPackage(".");
const name = me.name.split("/").pop();
const [file] = me.page;
const source = read(file);
const code = source
  .split("\n")
  .map((line) => (line.trim().startsWith("//") ? "" : line.replace(/ \/\/ .*$/, "")))
  .join("\n");
const problems = [];

const page = vm.createContext({ Path2D: class {} });
page.window = page;
const before = Object.keys(page);
try {
  vm.runInContext(source, page, { filename: file });
} catch (error) {
  problems.push(`doesn't load alone: ${error.message}`);
}
const added = Object.keys(page).filter((key) => !before.includes(key));
if (added.join() !== globalName(name))
  problems.push(`adds ${added.join(", ") || "nothing"} instead of ${globalName(name)}`);

for (const other of readdirSync("..")) {
  if (other === name || !readPackage(join("..", other))?.page) continue;
  if (new RegExp(`\\b${globalName(other)}\\b`).test(code))
    problems.push(`mentions ${globalName(other)}`);
}

if (/getElementById|querySelector\("#/.test(code)) problems.push("looks for an element by itself");
if (!source.split("\n")[0].includes(`From game-kit, packages/${name}.`))
  problems.push("its first line doesn't say where it is from");
if (read("CHANGELOG.md").match(/^## (\S+)/m)?.[1] !== me.version)
  problems.push(`CHANGELOG.md doesn't begin with ${me.version}`);

const tag = `${name}-${me.version}`;
const released = spawnSync("git", ["show", `${tag}:${file}`], { encoding: "utf8" });
if (released.status === 0 && released.stdout !== source)
  problems.push(`changed after ${tag} was released, so it needs a new version`);

if (problems.length) console.log(`${name}: ${problems.join("; ")}`);
else console.log(`ok   ${name} ${me.version} stands alone`);
process.exit(problems.length ? 1 : 0);
