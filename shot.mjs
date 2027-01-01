#!/usr/bin/env node
// From game-kit, packages/testing. Runs steps in a page and takes pictures, in headless Chrome or,
// with BROWSER=firefox, in Firefox.
//   game-shot <page> <out folder> <port> <WxH> [scale] < steps.txt        INJECT=a.js,b.js loads
//     scripts before the page's own. SERVE=dev/serve.mjs uses that server instead of plain files.
//     CALM=1 is a player who asked for less motion
// Each line of steps is:  js || picture-name   (either part may be left out; # starts a comment
// line). Only a single word at the very end is a picture's name, so || is fine inside the js. A
// step that ends in || and a word itself needs a ; after it. A step fails if it throws or returns
// an array with false in it, so checks read  return ["what should be true", x === 1]  . It also
// fails if the page logs an error, or if there were no steps at all.
// A line that starts with @finger or @mouse is real input through the browser, not an event made up
// in the page: its js returns the points, [[x, y], ...], pressed on the first, let go on the last.
// One point is a tap. @keys is the real keyboard: its js returns the keys, ["Tab", "Enter"].
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { start } from "./browser.mjs";
import { wait } from "./connect.mjs";
import { serveFiles } from "./files.mjs";

const [page, out, port = "8811", size = "390x844", scale = "1"] = process.argv.slice(2);
const [w, h] = size.split("x").map(Number);
if (page === undefined || !existsSync(out || "") || !/^\d+$/.test(port) || !(w && h)) {
  console.log("Use: game-shot <page> <out folder that exists> <port> <WxH> [scale] < steps.txt");
  process.exit(1);
}

const steps = readFileSync(0, "utf8")
  .split("\n")
  .filter((line) => line.trim() && !line.startsWith("#"));
if (!steps.length) {
  console.log("No steps came in");
  process.exit(1);
}

let wrong = 0;
let done = 0;
const fail = (...words) => {
  wrong += 1;
  console.log(...words);
};

const { SERVE } = process.env;
const server = SERVE && spawn("node", [SERVE, port], { stdio: ["ignore", "ignore", "inherit"] });
let browser = null;

const stopBoth = () => {
  server?.kill();
  browser?.stop();
};

// stopped halfway, or left alone: the browser must not run on for hours
const leave = () => {
  stopBoth();
  process.exit(1);
};
for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(signal, leave);
const parent = process.ppid;
setInterval(() => {
  if (process.ppid !== parent) leave();
}, 1000).unref();

async function answers(url) {
  for (let i = 0; i < 200; i++) {
    const up = await fetch(url).then(
      () => true,
      () => false,
    );
    if (up) return;
    await wait(100);
  }
  throw new Error("The web server didn't start");
}

async function loaded(ms) {
  await wait(ms);
  for (let i = 0; i < 100; i++) {
    const state = await browser.run(
      "return location.href !== 'about:blank' && document.readyState",
    );
    if (state.value === "complete") return;
    await wait(100);
  }
  throw new Error("The page didn't finish loading");
}

const isListOf = (value, isRight) => Array.isArray(value) && value.length && value.every(isRight);
const isPoint = (value) => Array.isArray(value) && value.every(Number.isFinite);
const isKey = (value) => typeof value === "string";

async function useKeys(keys) {
  if (!isListOf(keys, isKey)) {
    fail("FAIL", "@keys needs names of keys", JSON.stringify(keys));
    return;
  }
  await browser.keys(keys);
  await wait(60);
}

async function usePointer(kind, points) {
  if (!isListOf(points, isPoint)) {
    fail("FAIL", `@${kind} needs points`, JSON.stringify(points));
    return;
  }
  await browser.hand(points, kind);
  await wait(60);
}

function judge(value) {
  if (value === undefined) return;
  if (Array.isArray(value) && value.includes(false)) fail("FAIL", JSON.stringify(value));
  else console.log("ok  ", JSON.stringify(value));
}

async function runScript(js, input) {
  const reloads = js.includes("reload()");
  const { value, error, lost } = await browser.run(js);
  if (error) fail("FAIL", js.slice(0, 90), error);
  else if (lost && !reloads) fail("FAIL", "step was dropped:", js.slice(0, 90), lost);
  else if (input === "keys") await useKeys(value);
  else if (input) await usePointer(input, value);
  else judge(value);
  if (reloads) await loaded(1100);
}

async function runStep(line) {
  const [, input, js, picture] = line
    .trim()
    .match(/^(?:@(finger|mouse|keys)\s+)?(.*?)\s*(?:\|\|\s*([\w-]+))?$/);
  done += 1;
  if (js) await runScript(js, input);
  if (picture) {
    await wait(150);
    writeFileSync(`${out}/${picture}.png`, await browser.picture());
  }
}

const scripts = (process.env.INJECT || "").split(",").filter(Boolean);

try {
  browser = await start(process.env.BROWSER || "chrome", {
    port: Number(port) + 1000,
    w,
    h,
    scale: Number(scale),
    calm: !!process.env.CALM,
    inject: scripts.map((file) => readFileSync(file, "utf8")),
    error: (text) => fail("ERROR", text),
    begun: (starting) => {
      browser = starting; // so that it can be stopped before it answers
    },
  });
  const address = server ? `http://127.0.0.1:${port}/` : (await serveFiles(".", port)).address;
  const url = address + page;
  await answers(url);
  await browser.go(url);
  await loaded(1200);
  for (const line of steps) await runStep(line);
} catch (error) {
  fail("FAIL", error.message);
} finally {
  stopBoth();
}
console.log(`${done} of ${steps.length} steps, ${wrong} wrong`);
process.exit(wrong || done < steps.length ? 1 : 0);
