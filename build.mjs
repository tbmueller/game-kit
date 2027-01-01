#!/usr/bin/env node
// From game-kit, packages/build. Puts a game together: its own page/ and the page files of the
// packages in its package.json go into dist/, which is what gets put online and what the checks
// play.
// It stops if the page loads something that isn't there, if a package is a dependency but isn't
// loaded, or if a package that is loaded isn't a dependency (then its file is missing).
import { cpSync, existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";

const root = resolve(process.argv[2] || ".");
const page = join(root, "page");
const dist = join(root, "dist");
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const shortName = (name) => name.split("/").pop();

const game = readJson(join(root, "package.json"));
const problems = [];

rmSync(dist, { recursive: true, force: true });
cpSync(page, dist, { recursive: true });

const html = readFileSync(join(dist, "index.html"), "utf8");
const loaded = [...html.matchAll(/(?:src|href)="(?!https?:|data:|#)([^"]+)"/g)].map((m) => m[1]);

const { resolve: locate } = createRequire(join(root, "package.json"));
const used = [];
for (const name of Object.keys(game.dependencies || {})) {
  const folder = dirname(locate(name + "/package.json"));
  const shared = readJson(join(folder, "package.json"));
  if (!shared.page) continue;
  used.push(`${shortName(name)} ${shared.version}`);
  for (const file of shared.page) {
    if (existsSync(join(page, file)))
      problems.push(`page/${file} is in the way of the one from ${name}`);
    if (!loaded.includes(file))
      problems.push(`${name} is a dependency, but index.html doesn't load ${file}`);
    cpSync(join(folder, file), join(dist, file));
  }
}
for (const file of loaded)
  if (!existsSync(join(dist, file)))
    problems.push(
      `index.html loads ${file}, which is neither in page/ nor in a package this game depends on`,
    );

if (problems.length) {
  console.log(problems.join("\n"));
  process.exit(1);
}
const entries = readdirSync(dist, { recursive: true, withFileTypes: true });
const count = entries.filter((entry) => entry.isFile()).length;
const packages = used.length ? `, with ${used.join(", ")}` : "";
console.log(`${shortName(game.name)}: ${count} files in dist/${packages}`);
