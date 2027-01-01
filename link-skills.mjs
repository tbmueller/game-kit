// npm run skills      lets Claude use the skills in .claude/skills from every folder on this
// computer, not only from here: links in ~/.claude/skills. A skill of the same name that isn't ours
// is left alone.
import { lstatSync, mkdirSync, readdirSync, readlinkSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const from = join(import.meta.dirname, ".claude/skills");
const to = join(homedir(), ".claude/skills");

// what happened, in words
function link(name) {
  const source = join(from, name);
  const place = join(to, name);
  const there = lstatSync(place, { throwIfNoEntry: false });
  if (!there) {
    symlinkSync(source, place);
    return `linked ${name}`;
  }
  const isOurs = there.isSymbolicLink() && readlinkSync(place) === source;
  return isOurs ? `${name} is linked already` : `${name}: another skill has this name, left alone`;
}

mkdirSync(to, { recursive: true });
for (const name of readdirSync(from)) console.log(link(name));
