// From game-kit, packages/testing. The same few words for Chrome and for Firefox, without a
// library: chrome.mjs speaks Chrome's DevTools protocol, gecko.mjs Firefox's WebDriver BiDi, the
// one over a pipe, the other over a WebSocket (connect.mjs).
//   const b = await start("firefox", { port, w, h, scale, calm, inject: [source, ...], error, begun })
//     error(text) is told about every error in the page
//     begun({ stop }) is called as soon as the browser runs, before it answers
//   await b.go(url)
//   await b.run("return 1 + 1")       { value } or { error }, or { lost: true } if the page went away
//   await b.js("text of a script")    what it comes to; an error is told to error()
//   await b.hand([[x, y], ...], "finger")   real input through the browser: down on the first point,
//     along the others, up on the last. Also "mouse". A third number in a point: ms to stay there
//   await b.hand([[x, y]], "hover")   the mouse goes there and presses nothing
//   await b.keys(["Tab", "Enter"], 40)      real keys, each held for so many ms
//   await b.size(w, h, scale)         another window
//   await b.picture()                 a PNG
//   await b.devtools("Performance.getMetrics", {})   Chrome only: any word of its DevTools protocol
//   b.stop()                          at any time, also halfway
//   const port = await free()         a port that is free, and so is the one 1000 higher
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { homedir, tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import * as chrome from "./chrome.mjs";
import * as firefox from "./gecko.mjs";
import { wait } from "./connect.mjs";

const DRIVERS = { chrome, firefox };
export const NAMES = Object.keys(DRIVERS);

// ---- where the browsers are ----
export const home = join(homedir(), ".cache/game-kit");

const onPath = (name) =>
  (process.env.PATH || "")
    .split(delimiter)
    .map((folder) => join(folder, name))
    .find(existsSync);

const places = {
  chrome: () => [
    process.env.CHROME,
    join(homedir(), ".local/opt/chrome-headless-shell-linux64/chrome-headless-shell"),
    onPath("google-chrome"),
    onPath("chromium"),
  ],
  firefox: () => [process.env.FIREFOX, join(home, "firefox/firefox"), onPath("firefox")],
};
const advice = {
  chrome: "Chrome isn't here. Set CHROME",
  firefox: `Firefox isn't here. Get it with: node ${join(import.meta.dirname, "firefox.mjs")}`,
};

export const find = (name) =>
  places[name]().find((place) => place && (existsSync(place) || onPath(place)));

// ---- ports ----
const isOpen = (port) =>
  new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
  });

export async function free() {
  for (;;) {
    const port = 11000 + Math.floor(Math.random() * 18000);
    if ((await isOpen(port)) && (await isOpen(port + 1000))) return port;
  }
}

// ---- a script that is stopped takes its browsers with it ----
const running = new Set();

function stopAll() {
  for (const stop of [...running]) stop();
}

function stopAtTheEnd(stop) {
  running.add(stop);
  if (process.listeners("exit").includes(stopAll)) return;
  process.on("exit", stopAll);
  for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"])
    if (!process.listenerCount(signal)) process.on(signal, () => process.exit(1));
}

// A browser that was just stopped may still write into its folder.
function removeFolder(folder) {
  for (let i = 0; i < 3; i++)
    try {
      rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      return;
    } catch {
      // once more. At worst an empty profile stays in the temporary folder
    }
}

export async function start(
  name,
  { port, w, h, scale = 1, calm = false, inject = [], error = () => {}, begun = () => {} },
) {
  const program = find(name);
  if (!program) throw new Error(advice[name]);
  const driver = DRIVERS[name];
  const folder = mkdtempSync(join(tmpdir(), "shot-"));
  const child = spawn(program, driver.args({ port, folder, calm }), { stdio: driver.stdio });
  let ended = false;
  child.on("exit", () => {
    ended = true;
  });

  const stop = () => {
    running.delete(stop);
    child.kill();
    removeFolder(folder);
  };
  stopAtTheEnd(stop);
  begun({ stop });

  try {
    const contact = driver.contact({ child, port });
    let connection = null;
    for (let i = 0; !connection; i++) {
      if (ended || i > 400) throw new Error(`${name} didn't start`);
      await wait(100);
      connection = await driver.attach(contact);
    }
    const actions = await driver.drive(connection, { w, h, scale, calm, inject, error });
    const js = async (text) => {
      const answer = await actions.run(`return await (0, eval)(${JSON.stringify(text)})`);
      if (answer.error) error(answer.error);
      return answer.value;
    };
    return { name, stop, ...actions, js };
  } catch (failure) {
    stop();
    throw failure;
  }
}
