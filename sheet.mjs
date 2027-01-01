#!/usr/bin/env node
// From game-kit, packages/testing. Puts pictures side by side on one sheet, all equally high, to
// look at many at once or at old and new together.
//   game-sheet out.png 640 a.png b.png c.webp        640: how high
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { free, start } from "./browser.mjs";

const stop = (message) => {
  console.log(message);
  process.exit(1);
};

const [out, high, ...files] = process.argv.slice(2);
const height = Number(high);
if (!out || !(height > 0) || !files.length)
  stop("Use: game-sheet <out.png> <how high> <picture> ...");
const missing = files.filter((file) => !existsSync(file));
if (missing.length) stop("Not there: " + missing.join(", "));

const image = (file) => {
  const url = pathToFileURL(resolve(file)).href;
  return `<img src="${url.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}">`;
};

async function takeSheet(browser, page) {
  await browser.go(pathToFileURL(page).href);
  let sheet;
  for (let i = 0; i < 100 && !sheet; i++) {
    await new Promise((done) => setTimeout(done, 50));
    const { value } = await browser.run(`
      if (location.protocol !== "file:" || document.readyState !== "complete") return null;
      const broken = [...document.images].findIndex((image) => !image.naturalWidth);
      return { width: document.body.offsetWidth, broken };`);
    sheet = value;
  }
  if (!sheet) throw new Error("The sheet didn't load");
  if (sheet.broken >= 0) throw new Error("Not a picture: " + files[sheet.broken]);
  await browser.size(sheet.width, height);
  writeFileSync(out, await browser.picture());
  return `${out}: ${files.length} pictures, ${sheet.width}x${height}`;
}

const folder = mkdtempSync(join(tmpdir(), "sheet-"));
const page = join(folder, "sheet.html");
writeFileSync(
  page,
  `<!DOCTYPE html><meta charset="utf-8"><style>
    body { margin: 0; display: flex; gap: 10px; width: max-content; background: #fff }
    img { height: ${height}px; display: block }
  </style>${files.map(image).join("")}`,
);

const browser = await start("chrome", { port: await free(), w: 800, h: height });
try {
  console.log(await takeSheet(browser, page));
} catch (error) {
  console.log(error.message);
  process.exitCode = 1;
} finally {
  browser.stop();
  rmSync(folder, { recursive: true, force: true });
}
