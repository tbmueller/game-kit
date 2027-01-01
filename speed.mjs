#!/usr/bin/env node
// From game-kit, packages/testing. Is the game still light and quick on a phone?
//   game-speed        reads dev/speed.json, measures dist/ and fails if anything is over its limit
// Chrome plays a phone (phone.mjs). It is no real one, but the same every time and on every
// computer, so a change that makes the game slower shows.
//   { "phone": { "size": "390x844", "scale": 3, "processor": 4, "kbps": 9000, "delay": 85 },
//     "inject": ["steps.js", "dev/help.js"],       as in dev/checks.json
//     "before": "localStorage.x = 1",              runs once in the page, which is then opened
//                                                  anew: for a save with everything in it
//     "ready": "!!window.Game",                    true as soon as one can play
//     "limits": { "files": 30, "kb": 500, "paint": 900, "ready": 2000, "again": 700,
//                 "biggest": 150, "all": 6000 },
//     "actions": [{ "name": "open the album", "first": "...", "do": "...", "until": "...",
//                   "answers": 100, "blocks": 150, "takes": 900, "jerks": 2, "memory": 60 }],
//     "rounds": { "times": 20, "do": "...", "nodes": 20, "listeners": 5, "heap": 1 } }
// limits, for a first visit: how many files and kB until one can play, ms until something shows
// (paint) and until one can play (ready), the same on a second visit (again); biggest: kB of the
// biggest file in dist/; all: kB of all of dist/.
// actions, each done for the first time, with nothing kept from before, and measured three times:
// ms until the next picture after it (answers), the longest time in which the page can't react
// (blocks), ms until "until" is true (takes), how often a picture came so late that one sees it
// (jerks), and MB that the pictures on the page fill once they are unpacked (memory). "first" gets
// everything ready.
// rounds: does it leave something behind? What may be more after so many times than before.
// Leave out what doesn't matter. A time over its limit is measured once more, and the better one
// counts: another program can only make it slower. Run it alone, after the other checks.
import { readFileSync, statSync } from "node:fs";
import { wait } from "./connect.mjs";
import { Phone, filesIn } from "./phone.mjs";

const mapValues = (object, change) =>
  Object.fromEntries(Object.entries(object).map(([name, value]) => [name, change(value, name)]));
const middle = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)];
// the middle of each value, over several measurements
const middles = (measurements) =>
  mapValues(measurements[0], (_, name) => middle(measurements.map((one) => one[name])));

// ---- what runs in the page: functions, handed over as text ----
async function act(action, until) {
  const evaluate = window.eval;
  const nextPicture = () =>
    new Promise((done) => requestAnimationFrame(() => setTimeout(() => done(performance.now()))));
  await nextPicture();
  window.speedBlocks.length = 0;
  const begin = performance.now();
  const pictures = [begin];
  let watching = true;
  requestAnimationFrame(function note() {
    pictures.push(performance.now());
    if (watching) requestAnimationFrame(note);
  });
  const ending = evaluate(`(async () => { ${action} })()`);
  const answers = (await nextPicture()) - begin;
  await ending;
  while (!(await evaluate(`(async () => (${until}))()`))) {
    if (performance.now() - begin > 20000) throw new Error(`never came to: ${until}`);
    await new Promise((done) => setTimeout(done, 15));
  }
  const takes = performance.now() - begin;
  watching = false;
  const gaps = pictures.slice(1).map((time, i) => time - pictures[i]);
  await new Promise((done) => setTimeout(done, 100)); // the watcher is told a little later
  return {
    answers,
    takes,
    blocks: Math.max(0, ...window.speedBlocks),
    jerks: gaps.filter((gap) => gap > 50).length, // three pictures late: that can be seen
  };
}

// Every picture and canvas of the page, unpacked: 4 bytes a point, each file once
async function unpacked() {
  const sources = new Set();
  let points = 0;
  for (const element of document.querySelectorAll("*")) {
    if (element instanceof HTMLCanvasElement) points += element.width * element.height;
    if (element instanceof HTMLImageElement) sources.add(element.currentSrc);
    const { backgroundImage } = getComputedStyle(element);
    for (const [, url] of backgroundImage.matchAll(/url\("([^"]+)"\)/g)) sources.add(url);
  }
  sources.delete("");
  for (const source of sources) {
    const picture = new Image();
    picture.src = source;
    await picture.decode().catch(() => {});
    points += picture.naturalWidth * picture.naturalHeight;
  }
  return (points * 4) / 1e6;
}

// ---- measuring ----
async function visits(phone) {
  const all = [];
  let others = [];
  for (let i = 0; i < 3; i++) {
    await phone.begin();
    await phone.slow(true);
    const { others: servers, ...first } = await phone.visit();
    others = servers;
    await wait(500); // what loads after that belongs to the first visit
    await phone.leave();
    const { ready: again } = await phone.visit();
    all.push({ ...first, again });
  }
  return { ...middles(all), others };
}

async function play(phone, { first, do: action, until = "true" }) {
  const all = [];
  let memory = 0;
  for (let i = 0; i < 3; i++) {
    await phone.begin();
    await phone.visit();
    if (first) await phone.run(first);
    await phone.slow(true);
    all.push(await phone.call(act, action, until));
    await phone.slow(false);
    memory = Math.max(memory, await phone.call(unpacked));
  }
  return { ...middles(all), memory };
}

async function counts(phone) {
  await phone.browser.devtools("HeapProfiler.collectGarbage");
  const { metrics } = await phone.browser.devtools("Performance.getMetrics");
  const of = (name) => metrics.find((metric) => metric.name === name).value;
  return {
    nodes: of("Nodes"),
    listeners: of("JSEventListeners"),
    heap: of("JSHeapUsedSize") / 1e6,
  };
}

// The first two times may fill what is kept on purpose
async function repeat(phone, { times = 10, do: action }) {
  await phone.begin();
  await phone.visit();
  await phone.browser.devtools("Performance.enable");
  const go = async (count) => {
    for (let i = 0; i < count; i++) await phone.run(action);
  };
  await go(2);
  const before = await counts(phone);
  await go(times);
  const after = await counts(phone);
  return mapValues(after, (value, name) => value - before[name]);
}

function sizes(folder) {
  const kb = filesIn(folder).map((path) => statSync(path).size / 1000);
  return { biggest: Math.max(...kb), all: kb.reduce((sum, size) => sum + size, 0) };
}

// ---- comparing ----
const UNITS = {
  files: "files",
  kb: "kB",
  paint: "ms",
  ready: "ms",
  again: "ms",
  biggest: "kB",
  all: "kB",
  answers: "ms",
  blocks: "ms",
  takes: "ms",
  jerks: "times",
  memory: "MB",
  nodes: "nodes",
  listeners: "listeners",
  heap: "MB",
};
const WORDS = {
  kb: "loads",
  files: "loads",
  paint: "shows something after",
  ready: "can be played after",
};
const isTime = (name) => UNITS[name] === "ms";
const rounded = (value) => (value < 10 ? Math.round(value * 10) / 10 : Math.round(value));

// Not measured at all is too much as well.
const tooMuch = (values, limits) =>
  Object.keys(UNITS).filter(
    (name) => limits[name] !== undefined && !(values[name] <= limits[name]),
  );

function describe(name, value, limit, isOver) {
  const most = limit === undefined ? "" : ` of ${limit}`;
  const text = `${WORDS[name] || name} ${rounded(value)}${most} ${UNITS[name]}`;
  return isOver ? `TOO MUCH ${text}` : text;
}

async function check(what, limits, measure) {
  let values = await measure();
  let over = tooMuch(values, limits);
  if (over.some(isTime)) {
    const second = await measure();
    values = mapValues(values, (value, name) =>
      isTime(name) ? Math.min(value, second[name]) : value,
    );
    over = tooMuch(values, limits);
  }
  const measured = Object.keys(UNITS).filter((name) => values[name] !== undefined);
  const shown = measured.map((name) =>
    describe(name, values[name], limits[name], over.includes(name)),
  );
  console.log(`${over.length ? "FAIL" : "ok  "} ${what}: ${shown.join(", ")}`);
  const count = Object.keys(UNITS).filter((name) => limits[name] !== undefined).length;
  return { count, bad: over.length, values };
}

// A misspelled limit would never be broken
const OTHER_WORDS = ["name", "first", "do", "until", "times"];
function unknownWords({ limits = {}, actions = [], rounds = {} }) {
  const words = [limits, ...actions, rounds].flatMap(Object.keys);
  return words.filter((word) => !UNITS[word] && !OTHER_WORDS.includes(word));
}

const plan = JSON.parse(readFileSync("dev/speed.json", "utf8"));
const unknown = unknownWords(plan);
if (unknown.length) {
  console.log(`FAIL dev/speed.json has words that mean nothing: ${unknown.join(", ")}`);
  process.exit(1);
}
async function* measureAll(phone, { limits = {}, actions = [], rounds }) {
  const slower = await phone.calibrate();
  console.log(
    `     this computer takes ${rounded(slower)} times the usual time, the phone is adjusted to that`,
  );
  const { biggest, all, ...visiting } = limits;
  yield await check("dist", { biggest, all }, () => sizes("dist"));
  const visit = await check("a visit", visiting, () => visits(phone));
  if (visit.values.others.length)
    console.log(`     not measured, from other servers: ${visit.values.others.join(", ")}`);
  yield visit;
  for (const action of actions) yield await check(action.name, action, () => play(phone, action));
  if (rounds)
    yield await check(`left after ${rounds.times} rounds`, rounds, () => repeat(phone, rounds));
}

const began = Date.now();
const phone = await Phone.open(plan, "dist");
let total = 0;
let bad = 0;
try {
  for await (const result of measureAll(phone, plan)) {
    total += result.count;
    bad += result.bad;
  }
} catch (error) {
  bad += 1;
  console.log("FAIL", error.message);
} finally {
  phone.close();
}
for (const text of phone.errors) console.log("ERROR", text);
bad += phone.errors.length;
console.log(`${total} limits in ${Math.round((Date.now() - began) / 1000)} s, ${bad} broken`);
process.exit(bad || !total ? 1 : 0);
