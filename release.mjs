// npm run release            tags every package whose version has no tag yet, and pushes the tags
// npm run release -- --dry   only says what it would do
// A game can't ask npm for one folder of a repo. So a release is a commit that holds just that
// package, with a tag like save-1.0.0, and a game depends on
// github:tbmueller/game-kit#save-1.0.0
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const git = (...args) => {
  const { status, stdout, stderr } = spawnSync("git", args, { encoding: "utf8" });
  if (status) throw new Error(`git ${args.join(" ")}: ${stderr}`);
  return stdout.trim();
};

const tagOf = (name) => {
  const { version } = JSON.parse(readFileSync(`packages/${name}/package.json`, "utf8"));
  return `${name}-${version}`;
};

function release(name, tag) {
  const commit = git("commit-tree", `HEAD:packages/${name}`, "-m", tag);
  git("tag", tag, commit);
}

const dry = process.argv.includes("--dry");
if (!dry && git("status", "--porcelain")) {
  console.log("Commit first: a release is made from what is committed.");
  process.exit(1);
}

const released = new Set(git("tag").split("\n"));
const fresh = readdirSync("packages")
  .map((name) => ({ name, tag: tagOf(name) }))
  .filter(({ tag }) => !released.has(tag));

for (const { name, tag } of fresh) {
  console.log(tag);
  if (!dry) release(name, tag);
}
if (dry) console.log(`${fresh.length} to release`);
else {
  if (fresh.length) git("push", "-q", "origin", ...fresh.map(({ tag }) => `refs/tags/${tag}`));
  console.log(`${fresh.length} released`);
}
