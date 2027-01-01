#!/usr/bin/env node
// From game-kit, packages/build. Which shared packages have something newer than this game uses.
//   npx game-update                  only says so
//   npx game-update --take           takes the newest minor and patch versions. Then: npm test, and
//                                    look at the pictures
//   npx game-update --major save     takes a major version of one package. Read its CHANGELOG first:
//                                    the game has to change something
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

const { values: options } = parseArgs({
  options: { take: { type: "boolean" }, major: { type: "string" } },
});
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

const numbers = (version) => version.split(".").map(Number);
const majorOf = (version) => numbers(version)[0];
// above 0 if a is newer than b
const compare = (a, b) => {
  const [left, right] = [numbers(a), numbers(b)];
  const i = left.findIndex((n, k) => n !== right[k]);
  return i < 0 ? 0 : left[i] - right[i];
};

// "github:owner/repo#save-1.0.0", as npm writes it, or "git+https://...#save-1.0.0". Null for a
// package that isn't pinned like that.
function readSpec(spec) {
  const long = spec.replace(/^github:([^#]+)/, "git+https://github.com/$1.git");
  const [, url, part, version] = /^git\+(.+)#([a-z]+)-(\d+\.\d+\.\d+)$/.exec(long) || [];
  return url ? { url, part, version } : null;
}

const tagsByRepo = {};
function tagsOf(url) {
  tagsByRepo[url] ||= spawnSync("git", ["ls-remote", "--tags", url], { encoding: "utf8" })
    .stdout.split("\n")
    .map((line) => line.split("refs/tags/")[1])
    .filter(Boolean);
  return tagsByRepo[url];
}

const versionsOf = (url, part) =>
  tagsOf(url)
    .filter((tag) => tag.startsWith(part + "-"))
    .map((tag) => tag.slice(part.length + 1))
    .filter((version) => /^\d+\.\d+\.\d+$/.test(version))
    .sort(compare);

const wantedVersion = (part, version, versions) => {
  if (options.major === part) return versions.at(-1);
  if (options.take) return versions.filter((v) => majorOf(v) === majorOf(version)).at(-1);
  return version;
};

function installedVersion(name) {
  try {
    return readJson(`node_modules/${name}/package.json`).version;
  } catch {
    return null; // it isn't there
  }
}

function install(updates) {
  // by name: with a plain "npm install" npm keeps the commit that is in the lock file, whatever
  // package.json says
  const specs = updates.map(({ name, url, part, to }) => `${name}@git+${url}#${part}-${to}`);
  const { status } = spawnSync("npm", ["install", "--no-audit", "--no-fund", ...specs], {
    stdio: "inherit",
  });
  const missed = updates.filter(({ name, to }) => installedVersion(name) !== to);
  if (!status && !missed.length) return;
  const names = missed.map(({ name, to }) => `${name} ${to}`).join(", ");
  console.log("not taken: " + (names || "npm failed"));
  process.exit(1);
}

const game = readJson("package.json");
const pinned = Object.entries({ ...game.dependencies, ...game.devDependencies })
  .map(([name, spec]) => ({ name, ...readSpec(spec) }))
  .filter(({ url }) => url);

const updates = [];
for (const { name, url, part, version } of pinned) {
  const versions = versionsOf(url, part);
  const newest = versions.at(-1);
  if (!newest) {
    console.log(`${part}: can't read its versions`);
    process.exitCode = 1;
    continue;
  }
  if (compare(newest, version) > 0) {
    const isMajor = majorOf(newest) > majorOf(version);
    const warning = isMajor ? " (major: the game has to change something)" : "";
    console.log(`${part}: has ${version}, newest is ${newest}${warning}`);
  }
  const to = wantedVersion(part, version, versions);
  if (to && compare(to, version) > 0) updates.push({ name, url, part, to });
}
if (updates.length) install(updates);
console.log(`${pinned.length} packages, ${updates.length} updated`);
