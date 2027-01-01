#!/usr/bin/env node
// From game-kit, packages/testing. Runs a game's checks side by side: npx game-checks   Reads
// dev/checks.json:
//   { "node": ["dev/rules.mjs 1 50", ...], "page": [{ "steps": "dev/play.txt", "size": "390x844",
//     "inject": ["steps.js", "dev/help.js"] }, ...] }   (words without a folder are this package's
//     own)     "serve": "dev/serve.mjs" plays from that server instead of plain files, "page" is
//     where to begin there
// Every page check runs in Chrome and in Firefox; BROWSERS=firefox in front of the command asks for
// one of them. A browser that isn't there is a failure, not a pass.
// "size" may be a list, to run the same steps in several windows. "calm": true is a player who
// asked for less motion.
// Every check has 90 seconds, and six pages play at a time (JOBS=2 for a busy computer). It passes
// only if it ends by itself with no error, and it says how many ran, so a check that never started
// can't look like a pass. If one fails, the pictures its steps took are kept, and it says where.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NAMES, free } from "./browser.mjs";

const LIMIT = 90_000; // milliseconds
const here = import.meta.dirname;
const plan = JSON.parse(readFileSync("dev/checks.json", "utf8"));
const browsers = process.env.BROWSERS?.split(",") || NAMES;
const pictures = mkdtempSync(join(tmpdir(), "checks-"));
const began = Date.now();

// stopped halfway: stop them all
const running = new Set();
for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"])
  process.on(signal, () => {
    for (const child of running) child.kill();
    process.exit(1);
  });

function report(name, passed, output) {
  const lines = output.trim().split("\n");
  console.log(`${passed ? "ok  " : "FAIL"} ${name}: ${lines.at(-1)}`);
  if (passed) return;
  for (const line of lines.filter((l) => !l.startsWith("ok")).slice(0, 25))
    console.log("     " + line);
}

const run = (name, args, options = {}) =>
  new Promise((resolve) => {
    const child = spawn("node", args, { ...options, timeout: LIMIT });
    let output = "";
    running.add(child);
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (data) => {
        output += data;
      });
    child.on("close", (code) => {
      running.delete(child);
      report(name, code === 0, output);
      resolve(code === 0);
    });
  });

// So many jobs at a time. The time of a check begins with its turn.
function queue(places) {
  const waiting = [];
  return async (job) => {
    if (places) places -= 1;
    else await new Promise((resolve) => waiting.push(resolve));
    try {
      return await job();
    } finally {
      if (waiting.length) waiting.shift()();
      else places += 1;
    }
  };
}

// Each page check takes two ports, its own and the browser's 1000 higher. All are found before the
// first check starts, so that no two get the same.
async function freePorts(count) {
  const ports = [];
  while (ports.length < count) {
    const port = await free();
    if (!ports.some((other) => (other - port) % 1000 === 0)) ports.push(port);
  }
  return ports;
}

function playPage({ steps, size, calm, browser, page, inject = [], serve }, port) {
  const folder = join(pictures, `${browser}-${size}${calm ? "-calm" : ""}`);
  mkdirSync(folder, { recursive: true });
  const built = existsSync("dist/index.html") ? "dist/index.html" : "page/index.html";
  const scripts = inject.map((file) => (existsSync(file) ? file : join(here, file)));
  return run(
    `${steps} ${browser} ${size}${calm ? " calm" : ""}`,
    [join(here, "shot.mjs"), page ?? built, folder, String(port), size],
    {
      stdio: [openSync(steps, "r"), "pipe", "pipe"],
      env: {
        ...process.env,
        INJECT: scripts.join(","),
        CALM: calm ? "1" : "",
        BROWSER: browser,
        ...(serve ? { SERVE: serve, SITE_LOCAL: "1" } : {}),
      },
    },
  );
}

const pages = (plan.page || []).flatMap((check) =>
  browsers.flatMap((browser) =>
    [check.size || "390x844"].flat().map((size) => ({ ...check, size, browser })),
  ),
);
const ports = await freePorts(pages.length);
const inTurn = queue(Number(process.env.JOBS || 6));

const results = await Promise.all([
  ...(plan.node || []).map((command) => run(command, command.split(" "))),
  ...pages.map((check, i) => inTurn(() => playPage(check, ports[i]))),
]);

const failed = results.filter((passed) => !passed).length;
const seconds = Math.round((Date.now() - began) / 1000);
console.log(`${results.length} checks in ${seconds} s, ${failed} failed`);
if (failed && pages.length) console.log(`Their pictures are in ${pictures}`);
else rmSync(pictures, { recursive: true });
process.exit(failed || !results.length ? 1 : 0);
