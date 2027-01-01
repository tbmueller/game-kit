// From game-kit, packages/bake. For the script that makes a game's levels: the same work for level
// 1, 2, 3 ..., over several processors at once.
//   import { spread } from "@coven/bake/bake.mjs";
//   const all = await spread(import.meta.url, 60, (n) => best(n));      all[0] is what best(1) gave
// The script starts itself again for each part, with the same arguments. In those the line above
// never comes back, so whatever writes the file goes below it, and nothing above it may take long
// or print. Once in a script.
// What best(n) gives must hang on n alone, never on what was made before it: then the file is the
// same on any computer. The parts run at low priority, so the computer stays usable. An error in
// one ends it all.
import { fork } from "node:child_process";
import { availableParallelism, setPriority } from "node:os";
import { fileURLToPath } from "node:url";

let used = false;

export async function spread(script, count, work) {
  if (used) throw new Error("spread works once in a script: put the work of both into one");
  used = true;
  if (process.env.BAKE_PART && process.send) await doPart(count, work);
  return collect(script, count);
}

// In a script that was started again for one part: its share of the levels goes to the one that
// started it.
async function doPart(count, work) {
  const [first, step] = process.env.BAKE_PART.split("/").map(Number);
  setPriority(10);
  for (let n = first; n <= count; n += step) {
    const value = await work(n);
    await new Promise((sent) => process.send([n, value], sent));
  }
  process.exit(0);
}

async function collect(script, count) {
  const parts = Math.max(1, Math.min(8, availableParallelism() - 2, count));
  const values = [];
  const arrived = new Set();
  const children = [];
  const stopAll = () => children.forEach((child) => child.kill());

  const runPart = (part) =>
    new Promise((resolve, reject) => {
      const child = fork(fileURLToPath(script), process.argv.slice(2), {
        env: { ...process.env, BAKE_PART: `${part}/${parts}` },
        serialization: "advanced",
        stdio: ["ignore", "ignore", "inherit", "ipc"],
      });
      children.push(child);
      child.on("message", ([n, value]) => {
        values[n - 1] = value;
        arrived.add(n);
      });
      child.on("error", reject);
      child.on("close", (code) => {
        if (code) reject(new Error(`part ${part} of ${parts} failed`));
        else resolve();
      });
    });

  process.once("exit", stopAll);
  try {
    await Promise.all(Array.from({ length: parts }, (_, i) => runPart(i + 1)));
  } finally {
    stopAll();
  }
  if (arrived.size !== count) throw new Error(`${count - arrived.size} of ${count} are missing`);
  return values;
}
