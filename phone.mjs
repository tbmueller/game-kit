// From game-kit, packages/testing. A phone, played by Chrome: a slower processor and a slower
// connection than this computer has. It is no real phone, but the same one every time.
//   const phone = await Phone.open({ phone, inject, before, ready }, "dist")
//     phone: { size: "390x844", scale: 3, processor: 4, kbps: 9000, delay: 85 }, these if left out.
//     processor: so many times slower than the computer where USUAL_WORK was measured. The rest is
//     explained in speed.mjs
//   await phone.calibrate()    makes it equally fast on every computer; how much slower this one is
//   await phone.slow(true)     from now on a phone; false: as fast as the computer can
//   await phone.begin()        nothing kept from before, only the save that "before" makes. Not
//     slow, until slow(true)
//   await phone.visit()        opens the page and waits until one can play: { files, kb, paint, ready }
//   await phone.call(work, 1)  runs a function in the page and gives back what it returns
//   phone.browser, phone.errors, phone.close()
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { free, start } from "./browser.mjs";
import { wait } from "./connect.mjs";

const PHONE = { size: "390x844", scale: 3, processor: 4, kbps: 9000, delay: 85 };
const USUAL_WORK = 48; // ms that workOut() takes on the computer where the first limits were set
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".webp": "image/webp",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
// a page of our own with nothing in it: for an answer without text Chrome shows a page of its own,
// which may not touch localStorage
const EMPTY = "/nothing-here";
const TEXT = [".html", ".js", ".css", ".json", ".svg"];

export const filesIn = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));

const scriptText = (name) =>
  readFileSync(existsSync(name) ? name : join(import.meta.dirname, name), "utf8");

// ---- the server: files of dist/, text packed as a real one does it ----
function serve(folder, port) {
  const ready = new Map(
    filesIn(folder).map((path) => {
      const type = extname(path);
      const packed = TEXT.includes(type);
      const plain = readFileSync(path);
      const headers = {
        "content-type": TYPES[type] || "application/octet-stream",
        "cache-control": "max-age=3600",
        ...(packed && { "content-encoding": "br" }),
      };
      const name = path.slice(folder.length).replaceAll("\\", "/");
      return [name, { headers, body: packed ? brotliCompressSync(plain) : plain }];
    }),
  );
  ready.set(EMPTY, { headers: { "content-type": "text/html" }, body: "<!DOCTYPE html>" });
  const server = createServer((request, answer) => {
    const path = decodeURIComponent(new URL(request.url, "http://x").pathname);
    const file = ready.get(path === "/" ? "/index.html" : path);
    answer.writeHead(file ? 200 : 404, file?.headers);
    answer.end(file?.body);
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done(server)));
}

// ---- what runs in the page: functions, handed over as text ----
function watch() {
  performance.setResourceTimingBufferSize(5000);
  window.speedBlocks = [];
  new PerformanceObserver((list) => {
    for (const task of list.getEntries()) window.speedBlocks.push(task.duration);
  }).observe({ type: "longtask", buffered: true });
}

async function loaded() {
  // a light page can be played before its first picture is reported
  const findPaint = () => performance.getEntriesByName("first-contentful-paint")[0];
  for (let i = 0; i < 100 && !findPaint(); i++) await new Promise((done) => setTimeout(done, 20));
  const entries = [
    ...performance.getEntriesByType("navigation"),
    ...performance.getEntriesByType("resource"),
  ];
  const own = entries.filter((entry) => entry.name.startsWith(location.origin));
  const others = entries
    .filter((entry) => !own.includes(entry))
    .map((entry) => new URL(entry.name).host);
  return {
    files: own.length,
    kb: own.reduce((sum, entry) => sum + entry.encodedBodySize, 0) / 1000,
    paint: findPaint()?.startTime,
    others: [...new Set(others)],
  };
}

function workOut() {
  const begin = performance.now();
  let hash = 1;
  for (let i = 1; i < 60e6; i++) hash = Math.imul(hash ^ i, 16777619);
  return hash && performance.now() - begin;
}

// ---- the phone ----
export class Phone {
  static async open(plan, folder) {
    const phone = new Phone();
    phone.plan = plan;
    phone.look = { ...PHONE, ...plan.phone };
    phone.factor = phone.look.processor;
    const port = await free();
    phone.server = await serve(folder, port);
    phone.home = `http://127.0.0.1:${port}/`;
    const [w, h] = phone.look.size.split("x").map(Number);
    phone.browser = await start("chrome", {
      port: await free(),
      w,
      h,
      scale: phone.look.scale,
      inject: [`(${watch})()`, ...(plan.inject || []).map(scriptText)],
      error: (text) => phone.errors.push(text),
    });
    // letters from elsewhere would make every run different; which servers it asks is reported
    await phone.browser.devtools("Network.enable");
    await phone.browser.devtools("Network.setBlockedURLs", { urls: ["https://*"] });
    return phone;
  }

  errors = [];

  close() {
    this.browser.stop();
    this.server.close();
    this.server.closeAllConnections();
  }

  async run(script) {
    const { value, error, lost } = await this.browser.run(script);
    if (error || lost) throw new Error(error || lost);
    return value;
  }

  call(work, ...values) {
    return this.run(`return await (${work})(...${JSON.stringify(values)})`);
  }

  async slow(on) {
    const { kbps, delay } = this.look;
    await this.browser.devtools("Emulation.setCPUThrottlingRate", { rate: on ? this.factor : 1 });
    await this.browser.devtools("Network.emulateNetworkConditions", {
      offline: false,
      latency: on ? delay : 0,
      downloadThroughput: on ? kbps * 125 : -1,
      uploadThroughput: on ? kbps * 125 : -1,
    });
  }

  // From the address to where one can play
  async visit() {
    await this.browser.go(this.home);
    const canPlay = this.plan.ready || 'document.readyState === "complete"';
    const script = `
      const isHere = document.readyState !== "loading" && location.pathname === "/";
      return isHere && (${canPlay}) ? performance.now() : 0`;
    const end = Date.now() + 30_000;
    while (Date.now() < end) {
      const { value: ready } = await this.browser.run(script);
      if (ready) return { ...(await this.call(loaded)), ready };
      await wait(20);
    }
    throw new Error("One could never play");
  }

  // An empty page of the same address, so that nothing of the game is running
  async leave() {
    await this.browser.go(new URL(EMPTY, this.home).href);
    await wait(150);
  }

  // The game with the save to begin with, not open yet. "before" runs only once, because it may need
  // the game's own code; after that its outcome is put back
  async begin() {
    await this.slow(false);
    await this.leave();
    await this.run("localStorage.clear(); sessionStorage.clear()");
    if (this.plan.before) {
      this.saved ||= await this.makeSave();
      await this.run(`Object.assign(localStorage, ${JSON.stringify(this.saved)})`);
    }
    await this.browser.devtools("Network.clearBrowserCache");
  }

  async makeSave() {
    await this.visit();
    await this.run(this.plan.before);
    await this.leave();
    return this.run("return { ...localStorage }");
  }

  // Chrome slows its processor by a factor, so the same factor makes another phone on another
  // computer. How fast this one is just now decides the factor
  async calibrate() {
    await this.slow(false);
    await this.leave();
    const runs = [];
    for (let i = 0; i < 5; i++) runs.push(await this.call(workOut));
    const slower = Math.min(...runs) / USUAL_WORK;
    this.factor = Math.max(1, this.look.processor / slower);
    return slower;
  }
}
