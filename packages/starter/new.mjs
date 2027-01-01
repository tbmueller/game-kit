// npm run new -- my-game "What it is"      makes a game next to this repo, as a repo of its own,
// from the starter: header, undo, hint, start over, list of levels, saving, and checks that pass.
// Then replace its rules (logic.js) and drawings (art.js).
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const COPIED = [
  "page",
  "dev",
  "AGENTS.md",
  "CLAUDE.md",
  "README.md",
  ".gitignore",
  ".prettierignore",
];

const kit = join(import.meta.dirname, "../..");
const [name = "", about = ""] = process.argv.slice(2);
const folder = join(process.env.INTO || join(kit, ".."), name);
const title = name.replaceAll("-", " ").replace(/^./, (letter) => letter.toUpperCase());

const stop = (message) => {
  console.log(message);
  process.exit(1);
};
if (!/^[a-z][a-z0-9-]*$/.test(name)) stop('Use: npm run new -- my-game "What it is"');
if (existsSync(folder)) stop(`${name} is there already`);

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

// The kit's packages as a game gets them: from GitHub, each at the version it has now.
const pin = (dependencies) =>
  Object.fromEntries(
    Object.keys(dependencies).map((dependency) => {
      const part = dependency.split("/").pop();
      const { version } = readJson(join(kit, "packages", part, "package.json"));
      return [dependency, `github:tbmueller/game-kit#${part}-${version}`];
    }),
  );

function packageFile() {
  const starter = readJson(join(import.meta.dirname, "package.json"));
  const { prettier } = readJson(join(kit, "package.json")).devDependencies;
  return {
    name,
    version: "1.0.0",
    private: true,
    description: about || title,
    scripts: {
      build: "game-build",
      pretest: "game-build",
      test: "game-checks && game-speed",
      format: "prettier --write .",
    },
    prettier: "@coven/build/prettier.json",
    dependencies: pin(starter.dependencies),
    devDependencies: { ...pin(starter.devDependencies), prettier },
  };
}

function replaceIn(file, from, to) {
  const path = join(folder, file);
  const text = readFileSync(path, "utf8");
  if (!text.includes(from)) throw new Error(`${file} has no ${from}`);
  writeFileSync(
    path,
    text.replaceAll(from, () => to),
  );
}

for (const item of COPIED)
  cpSync(join(import.meta.dirname, item), join(folder, item), { recursive: true });
writeFileSync(join(folder, "package.json"), JSON.stringify(packageFile(), null, 2) + "\n");

for (const file of ["page/game.js", "dev/play.txt", "AGENTS.md"]) replaceIn(file, "my-game", name);
for (const file of ["page/index.html", "AGENTS.md", "README.md"]) replaceIn(file, "My game", title);
if (about)
  for (const file of ["AGENTS.md", "README.md"])
    replaceIn(file, "What it is.", about.replace(/\.?$/, "."));

if (!process.env.INTO) {
  spawnSync("git", ["init", "-q", "-b", "main"], { cwd: folder, stdio: "inherit" });
  spawnSync("npm", ["install", "--no-audit", "--no-fund"], { cwd: folder, stdio: "inherit" });
}
console.log(`${folder} is ready: npm test`);
