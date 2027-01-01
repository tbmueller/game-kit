// game-speed lets a light page through and notices each way in which one can be slow.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = mkdtempSync(join(tmpdir(), "speed-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));

const LIMITS = { files: 3, kb: 5, paint: 500, ready: 700, again: 500, biggest: 5, all: 10 };
const ACTION = {
  name: "tap",
  do: "tap()",
  answers: 90,
  blocks: 80,
  takes: 400,
  jerks: 1,
  memory: 1,
};
const ROUNDS = { times: 5, do: "tap()", nodes: 3, listeners: 3, heap: 1 };

// A page with one script, whose tap() does `work`
function measure(name, { work = "", script = "", head = "", ...plan }) {
  const game = join(root, name);
  mkdirSync(join(game, "dist"), { recursive: true });
  mkdirSync(join(game, "dev"));
  const page = `<!DOCTYPE html><meta charset="utf-8">${head}<p>Hello</p><script src="game.js"></script>`;
  writeFileSync(join(game, "dist/index.html"), page);
  writeFileSync(join(game, "dist/game.js"), `function tap() { ${work} }\n${script}`);
  writeFileSync(join(game, "dev/speed.json"), JSON.stringify({ limits: LIMITS, ...plan }));
  return new Promise((done) =>
    execFile(
      process.execPath,
      [join(import.meta.dirname, "speed.mjs")],
      { cwd: game },
      (error, out) => done({ passed: !error, out }),
    ),
  );
}

const busy = (ms) => `for (const end = performance.now() + ${ms}; performance.now() < end; );`;
const noise = Array.from({ length: 9000 }, () => Math.random().toString(36)).join("");

const FAULTS = {
  "a script too big to load quickly": [{ script: `// ${noise}` }, /TOO MUCH loads \d+ of 5 kB/],
  "a page that is busy before one can play": [
    { script: busy(900) },
    /TOO MUCH can be played after/,
  ],
  "an action that keeps the page from answering": [
    { work: busy(200), actions: [ACTION] },
    /TOO MUCH answers .* TOO MUCH blocks/,
  ],
  "a picture that is huge once unpacked": [
    {
      work: "const c = document.createElement('canvas'); c.width = c.height = 1000; document.body.append(c);",
      actions: [ACTION],
    },
    /TOO MUCH memory 4 of 1 MB/,
  ],
  "elements that are left behind": [
    { work: "document.body.append(document.createElement('i'));", rounds: ROUNDS },
    /TOO MUCH nodes 5 of 3/,
  ],
  "listeners that are left behind": [
    { work: "document.addEventListener('click', () => 1);", rounds: ROUNDS },
    /TOO MUCH listeners 5 of 3/,
  ],
  "an error in the page": [{ script: "nothing.there();" }, /ERROR ReferenceError/],
  "an ending that never comes": [
    { actions: [{ ...ACTION, do: "throw new Error('no such button')" }] },
    /FAIL .*no such button/,
  ],
  "a limit that is misspelled": [{ limits: { redy: 1 } }, /mean nothing: redy/],
  "a plan without a single limit": [{ limits: {} }, /0 limits/],
};

describe("game-speed", { concurrency: 2 }, () => {
  test("lets a light page through, and counts every limit", async () => {
    const plan = {
      work: "document.body.dataset.tapped = 1;",
      actions: [{ ...ACTION, until: "document.body.dataset.tapped" }],
      rounds: ROUNDS,
    };
    const { passed, out } = await measure("light", plan);
    assert.ok(passed, out);
    assert.match(out, /^15 limits in \d+ s, 0 broken$/m);
  });

  for (const [name, [plan, message]] of Object.entries(FAULTS))
    test(`notices ${name}`, async () => {
      const { passed, out } = await measure(name.replaceAll(" ", "-"), plan);
      assert.ok(!passed, out);
      assert.match(out, message);
    });

  test("starts with the save that was asked for", async () => {
    const { passed, out } = await measure("save", {
      before: "localStorage.level = 7",
      script: "window.level = localStorage.level;",
      ready: "true",
      actions: [{ ...ACTION, do: "if (level !== '7') throw new Error('no save')" }],
    });
    assert.ok(passed, out);
  });
});
