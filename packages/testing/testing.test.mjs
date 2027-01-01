// The test tools notice what they should, in Chrome and in Firefox.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFile, spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { NAMES, free } from "./browser.mjs";
import { args } from "./chrome.mjs";
import { serveFiles } from "./files.mjs";

const here = import.meta.dirname;
const tool = (name) => join(here, name);
const root = mkdtempSync(join(tmpdir(), "testing-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));

const put = (file, text) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), text);
  return join(root, file);
};

const PAGE = put(
  "page.html",
  `<!DOCTYPE html>
  <style>
    body { margin: 0 }
    button { position: absolute; width: 60px; height: 60px; padding: 0 }
    @media (prefers-reduced-motion: reduce) { #a { opacity: .5 } }
  </style>
  <button id="a" style="left: 0; top: 0">a</button>
  <button id="b" style="left: 50px; top: 0">b</button>
  <button id="c" style="left: 100px; top: 300px; width: 30px">c</button>
  <button id="d" style="left: -20px; top: 500px">d</button>
  <button id="e" hidden style="display: none">e</button>
  <p id="line" style="position: absolute; top: 560px; margin: 0">short</p>
  <p id="tight" style="position: absolute; top: 600px; margin: 0; width: 40px; height: 20px">much too long for it</p>
  <canvas width="9" height="9"></canvas>`,
);

// writes down every real event in window.seen
const HAND = put(
  "hand.html",
  `<!DOCTYPE html>
  <style>body { margin: 0 } div { width: 390px; height: 844px; touch-action: none }</style>
  <div id="d"></div>
  <button id="b" onclick="window.hit = 1">b</button>
  <script>
    window.seen = [];
    addEventListener("keydown", (e) => seen.push([e.key, e.isTrusted]));
    for (const type of ["pointerdown", "pointermove", "pointerup"])
      d.addEventListener(type, (e) => {
        if (type === "pointerdown") d.setPointerCapture(e.pointerId);
        if (type === "pointermove" && !e.buttons) return;
        const place = [Math.round(e.clientX), Math.round(e.clientY)];
        seen.push([type, ...place, e.pointerType, e.isTrusted]);
      });
  </script>`,
);

// a game with the usual ids, whose levels take a moment to open
const GAME = put(
  "game.html",
  `<!DOCTYPE html>
  <canvas id="table" width="80" height="60"></canvas>
  <p id="say">hello</p>
  <button id="next" hidden>next</button>
  <button id="levels">levels</button>
  <dialog id="book"><div id="grid"></div></dialog>
  <script>
    window.Game = { still: true, level: 1 };
    levels.onclick = () => book.showModal();
    const open = (level) => {
      Game.level = level;
      Game.still = true;
      next.hidden = level !== 5;
      table.getContext("2d").fillRect(0, 0, level * 4, 20);
    };
    for (let level = 1; level < 9; level++) {
      const button = document.createElement("button");
      button.textContent = level;
      button.onclick = () => {
        book.close();
        Game.still = false;
        setTimeout(open, 150, level);
      };
      grid.append(button);
    }
  </script>`,
);

const run = (args, { input = "", env = {}, cwd = root } = {}) =>
  new Promise((resolve) => {
    const child = execFile(
      process.execPath,
      args,
      { cwd, timeout: 80_000, env: { ...process.env, ...env } },
      (error, stdout, stderr) =>
        resolve({ code: error ? error.code || 1 : 0, out: stdout + stderr }),
    );
    child.stdin.end(input);
  });

const relative = (file) => file.slice(root.length + 1);

// Plays steps, one to a line.
const shot = async (steps, env = {}, page = PAGE) => {
  const port = String(await free());
  return run([tool("shot.mjs"), relative(page), root, port, "390x844"], {
    input: steps.join("\n") + "\n",
    env: { INJECT: tool("steps.js"), ...env },
  });
};

const passes = ({ code, out }) => assert.equal(code, 0, out);
const fails = ({ code, out }) => assert.equal(code, 1, out);

const answers = (port) =>
  fetch(`http://127.0.0.1:${port}/`).then(
    () => true,
    () => false,
  );

const until = async (isSo) => {
  for (let i = 0; i < 100; i++) {
    if (await isSo()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.fail(`never: ${isSo}`);
};

const inEach = (name, check) => {
  for (const BROWSER of NAMES) test(`${BROWSER}: ${name}`, () => check(BROWSER));
};

describe("the test tools", { concurrency: 2 }, () => {
  inEach(
    "|| in a step is JavaScript; a word at the very end names the picture",
    async (BROWSER) => {
      const pictures = [`${BROWSER}-both`, `${BROWSER}-only`];
      const result = await shot(
        [
          "# a comment",
          'const x = 0 || 5; return ["or", x === 5 || false]',
          `return ["both", (null || true)] || ${pictures[0]}`,
          `|| ${pictures[1]}`,
        ],
        { BROWSER },
      );
      passes(result);
      assert.match(result.out, /3 of 3 steps, 0 wrong/);
      for (const picture of pictures) assert.ok(existsSync(join(root, picture + ".png")), picture);
    },
  );

  inEach("false, an error and no steps at all each fail", async (BROWSER) => {
    fails(await shot(['return ["no", false]'], { BROWSER }));
    fails(await shot(["nothing.here()"], { BROWSER }));
    fails(await shot(["# only a comment"], { BROWSER }));
  });

  inEach("the layout words name what is wrong", async (BROWSER) => {
    const steps = [
      'return ["outside", same(outside("button"), ["d"]), outside("button")]',
      'return ["small", same(small("button"), ["c"]), small("button")]',
      'return ["crowded", same(crowded("button"), ["a and b"]), crowded("button")]',
      'return ["fits", fits("line"), !fits("tight")]',
      'const g = document.querySelector("canvas").getContext("2d"); setTimeout(() => g.fillRect(0, 0, 1, 1), 50); return ["painted", (await painted(150)) === 1, (await painted(100)) === 0]',
      'squint(4); return ["blurred", document.documentElement.style.filter.includes("4px")]',
    ];
    passes(await shot(steps, { BROWSER }));
  });

  inEach("less motion reaches the script and the styles", async (BROWSER) => {
    const steps = [
      'const less = matchMedia("(prefers-reduced-motion: reduce)").matches; return ["calm", less && getComputedStyle(a).opacity === "0.5"]',
    ];
    passes(await shot(steps, { BROWSER, CALM: "1" }));
    fails(await shot(steps, { BROWSER }));
  });

  inEach("@finger, @mouse and @keys are real input", async (BROWSER) => {
    const steps = [
      "@finger return [[50, 60], [200, 300]]",
      'return ["finger", same([seen[0], seen.at(-1)], [["pointerdown", 50, 60, "touch", true], ["pointerup", 200, 300, "touch", true]]) && seen.length > 6, seen]',
      "seen.length = 0",
      "@mouse return [[70, 80]]",
      'return ["mouse", same(seen, [["pointerdown", 70, 80, "mouse", true], ["pointerup", 70, 80, "mouse", true]]), seen]',
      "seen.length = 0",
      '@keys return ["ArrowLeft", "Enter", "a"]',
      'return ["keys", same(seen, [["ArrowLeft", true], ["Enter", true], ["a", true]]), seen]',
      "b.focus()",
      '@keys return ["Enter"]',
      'return ["Enter presses a button", window.hit === 1 && document.hasFocus()]',
    ];
    passes(await shot(steps, { BROWSER }, HAND));
  });

  inEach("drag makes up a stroke of the kind that is asked for", async (BROWSER) => {
    const steps = [
      'd.setPointerCapture = () => {}; await drag(d, [[5, 5], [9, 9]], true, "touch"); return ["touch", same(seen, [["pointerdown", 5, 5, "touch", false], ["pointerup", 9, 9, "touch", false]]), seen]',
    ];
    passes(await shot(steps, { BROWSER }, HAND));
  });

  inEach("the stand-in account works, on the page only", async (BROWSER) => {
    const steps = [
      'const db = await claude.use("db"); await db.doc("x").set({ n: 3 }); return ["saved", cloud().n === 3 && writes === 1 && overlaps === 0]',
    ];
    passes(await shot(steps, { BROWSER, INJECT: tool("account.js") }));
  });

  inEach("the words for a game with the usual ids, and its own word wins", async (BROWSER) => {
    const steps = [
      'const before = look(); await S(5); return ["level 5, once all is still", Game.level === 5 && over() && look() !== before && look() === look()]',
      'await S(2); return ["it speaks", Game.level === 2 && !over() && say() === "hello", say()]',
      'setTimeout(() => { window.late = 1 }, 300); await until(() => window.late); return ["it waits", window.late === 1]',
    ];
    passes(await shot(steps, { BROWSER }, GAME));
    const own = put("own.js", 'window.say = () => "mine";');
    const INJECT = `${tool("steps.js")},${own}`;
    passes(await shot(['return ["mine", say() === "mine"]'], { BROWSER, INJECT }, GAME));
  });

  // The browser names the folder of its profile, so each of these gets a place of its own for it
  const ownPlace = () => {
    const TMPDIR = mkdtempSync(join(root, "own-"));
    return { env: { ...process.env, TMPDIR }, TMPDIR };
  };
  const isRunning = (folder) => spawnSync("pgrep", ["-f", `${folder}/shot-`]).status === 0;

  inEach("stopped halfway, it goes, and the server with it", async (BROWSER) => {
    const port = await free();
    const { env, TMPDIR } = ownPlace();
    const args = [tool("shot.mjs"), "page.html", root, String(port), "390x844"];
    const child = spawn("node", args, {
      cwd: root,
      stdio: ["pipe", "ignore", "ignore"],
      env: { ...env, BROWSER },
    });
    child.stdin.end("await new Promise((r) => setTimeout(r, 60000))\n");
    await until(() => isRunning(TMPDIR));
    await until(() => answers(port));
    child.kill("SIGTERM");
    await until(() => !isRunning(TMPDIR));
    await until(async () => !(await answers(port)));
  });

  test("so it does when what started it is gone", async () => {
    const port = await free();
    const { env, TMPDIR } = ownPlace();
    const steps = put("long.txt", "await new Promise((r) => setTimeout(r, 60000))\n");
    const command = `node ${tool("shot.mjs")} page.html ${root} ${port} 390x844 < ${steps} & wait`;
    const shell = spawn("sh", ["-c", command], { cwd: root, stdio: "ignore", env });
    await until(() => isRunning(TMPDIR));
    shell.kill("SIGKILL");
    await until(() => !isRunning(TMPDIR));
    await until(async () => !(await answers(port)));
  });

  test("a script of its own that is stopped takes its browser with it", async () => {
    const { env, TMPDIR } = ownPlace();
    const script = put(
      "alone.mjs",
      `import { start } from ${JSON.stringify(tool("browser.mjs"))};
      await start("chrome", { w: 100, h: 100 });
      setInterval(() => {}, 1000);`,
    );
    const child = spawn("node", [script], { stdio: "ignore", env });
    await until(() => isRunning(TMPDIR));
    child.kill("SIGTERM");
    await until(() => !isRunning(TMPDIR));
  });

  test("@finger without points fails, and so does a browser that isn't there", async () => {
    fails(await shot(["@finger return 5"]));
    const env = { BROWSER: "firefox", FIREFOX: "", HOME: root, PATH: root };
    const result = await shot(["return 1"], env);
    fails(result);
    assert.match(result.out, /game-firefox|Firefox isn't here/);
  });

  test("game-checks plays dist/ when it is there, and knows its own words", async () => {
    put("game/dist/index.html", "<!DOCTYPE html><p id=a>built</p>");
    put("game/page/index.html", "<!DOCTYPE html><p id=a>not built</p>");
    put("game/dev/play.txt", 'return ["built", text("a") === "built"]\n');
    const check = { steps: "dev/play.txt", size: ["390x844", "740x360"], inject: ["steps.js"] };
    put("game/dev/checks.json", JSON.stringify({ page: [check] }));
    const result = await run([tool("checks.mjs")], { cwd: join(root, "game") });
    passes(result);
    assert.match(result.out, /firefox 740x360[^]*4 checks .* 0 failed/);
  });

  test("nobody else on this computer sees the files or the browser", async () => {
    const port = await free();
    const { address } = await serveFiles(root, port);
    const statusOf = (url) => fetch(url).then((answer) => answer.status);
    assert.equal(await statusOf(address + "page.html"), 200);
    assert.equal(await statusOf(`http://127.0.0.1:${port}/page.html`), 404);
    assert.equal(await statusOf(`${address}..%2f..%2f..%2f..%2fetc%2fpasswd`), 404);
    assert.ok(!args({ folder: root }).some((word) => word.includes("port")));
  });

  test("game-sheet puts pictures side by side, and says which one is missing or broken", async () => {
    passes(await shot(["|| one", "|| two"]));
    put("text.png", "not a picture");
    const sheet = (...pictures) => run([tool("sheet.mjs"), "sheet.png", "422", ...pictures]);

    passes(await sheet("one.png", "two.png"));
    const png = readFileSync(join(root, "sheet.png"));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [400, 422]);

    const missing = await sheet("one.png", "three.png");
    fails(missing);
    assert.match(missing.out, /Not there: three.png/);
    const broken = await sheet("one.png", "text.png");
    fails(broken);
    assert.match(broken.out, /Not a picture: text.png/);
  });
});
