#!/usr/bin/env node
// From game-kit, packages/testing. npx game-firefox      gets today's Firefox from Mozilla for the
// checks, into ~/.cache/game-kit, compares it with Mozilla's own checksum, and touches no other
// Firefox. Again: a newer one. Linux only; elsewhere set FIREFOX to yours.
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { find, home } from "./browser.mjs";

const MOZILLA = "https://download.mozilla.org/?product=firefox-latest-ssl&lang=en-US";
// what Mozilla calls each kind of computer: in the address above, and in its folders
const COMPUTERS = {
  x64: { os: "linux64", folder: "linux-x86_64" },
  arm64: { os: "linux64-aarch64", folder: "linux-aarch64" },
};

const stop = (message, code) => {
  console.log(message);
  process.exit(code);
};

async function download({ os, folder }) {
  const answer = await fetch(`${MOZILLA}&os=${os}`);
  if (!answer.ok) stop("Mozilla answered " + answer.status, 1);
  const data = Buffer.from(await answer.arrayBuffer());

  const [release, file] = answer.url.split(`/${folder}/`);
  const name = `${folder}/${decodeURIComponent(file)}`;
  const sums = await fetch(release + "/SHA256SUMS").then((r) => r.text());
  const right = sums.split("\n").find((line) => line.endsWith("  " + name));
  const sum = createHash("sha256").update(data).digest("hex");
  if (right?.split(" ")[0] !== sum)
    stop("The download doesn't match Mozilla's checksum, so it wasn't unpacked", 1);
  return data;
}

function unpack(data) {
  mkdirSync(home, { recursive: true });
  const fresh = mkdtempSync(join(home, "new-"));
  const place = join(home, "firefox");
  writeFileSync(join(fresh, "firefox.tar"), data);
  if (spawnSync("tar", ["xf", "firefox.tar"], { cwd: fresh, stdio: "inherit" }).status)
    stop("Couldn't unpack it", 1);
  rmSync(place, { recursive: true, force: true });
  renameSync(join(fresh, "firefox"), place);
  rmSync(fresh, { recursive: true });
  return join(place, "firefox");
}

const computer = process.platform === "linux" && COMPUTERS[process.arch];
if (!computer) {
  const mine = find("firefox");
  if (mine) stop("There is one: " + mine, 0);
  stop("Install Firefox and set FIREFOX to it", 1);
}
const firefox = unpack(await download(computer));
const { stdout } = spawnSync(firefox, ["--version"], { encoding: "utf8" });
console.log(`${stdout.trim()} is ready`);
