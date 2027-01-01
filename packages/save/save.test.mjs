// node --test   page/save.js against a stand-in account, in Node.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const code = readFileSync(new URL("save.js", import.meta.url), "utf8");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// waits for a thing and not for a time: a slow computer needs longer
const until = async (is) => {
  for (let i = 0; i < 1000 && !is(); i++) await wait(5);
};

// One browser, and the account behind it. device: what the browser has kept, as a save or as text.
// out: the player is signed out. silent: the account never says what it has.
function world({ device, account, out, silent } = {}) {
  const box = new Map();
  if (device !== undefined)
    box.set("g", typeof device === "string" ? device : JSON.stringify(device));

  const w = {
    account,
    writes: 0,
    overlaps: 0,
    fail: 0, // so many writes go wrong
    notes: [],
    adopted: [],
    busy: false,
  };
  const listeners = [];
  const whenHidden = [];
  let isWriting = false;

  const snapshot = () => ({
    exists: !!w.account,
    data: () => w.account,
    metadata: { fromCache: false },
  });
  const nothingYet = { exists: false, data: () => undefined, metadata: { fromCache: true } };
  const tellAll = () => listeners.forEach((listener) => listener(snapshot()));

  const doc = (path) => {
    w.path = path;
    return {
      get: async () => snapshot(),
      onSnapshot: (listener, onError) => {
        w.breakConnection = onError;
        listeners.push(listener);
        setTimeout(() => listener(nothingYet), 5);
        if (!silent) setTimeout(() => listener(snapshot()), 30);
      },
      set: async (save) => {
        if (isWriting) w.overlaps += 1;
        isWriting = true;
        await wait(15);
        isWriting = false;
        if (w.fail) {
          w.fail -= 1;
          throw { code: "unavailable" };
        }
        w.writes += 1;
        w.account = save;
        tellAll();
      },
    };
  };
  const parts = { user: { id: async () => "u1" }, db: { doc } };

  const window = out ? {} : { claude: { use: async (name) => parts[name] } };
  const document = {
    hidden: false,
    addEventListener: (_, listener) => whenHidden.push(listener),
  };
  const localStorage = {
    getItem: (key) => box.get(key) ?? null,
    setItem: (key, text) => box.set(key, text),
  };
  // the wait before a failed write is tried again is long: here it is short
  const quickTimeout = (then, ms) => setTimeout(then, ms > 1000 ? 60 : ms);
  const load = new Function("window", "document", "localStorage", "setTimeout", code);
  load(window, document, localStorage, quickTimeout);

  w.save = window.Save({
    key: "g",
    first: { level: 1, bag: [] },
    sane: (save) => save.level >= 1 && Array.isArray(save.bag),
    further: (a, b) => a.level - b.level,
    adopt: (save) => w.adopted.push(save.level),
    note: (text) => w.notes.push(text),
    busy: () => w.busy,
  });
  return Object.assign(w, {
    window,
    local: () => JSON.parse(box.get("g") ?? "null"),
    elsewhere: (save) => {
      w.account = save;
      tellAll();
    },
    leave: () => {
      document.hidden = true;
      whenHidden.forEach((listener) => listener());
    },
    last: () => w.notes.at(-1),
  });
}

const old = { level: 9, bag: ["a"], at: 100 };
test("progress goes up to the player's private corner", async () => {
  const w = world({ device: old });
  w.save.start();
  await wait(300);
  assert.deepEqual(w.account, old);
  assert.equal(w.path, "data/users/u1/progress");
  assert.match(w.last(), /your Claude account/);
});

test("a new device picks the game up and writes nothing", async () => {
  const w = world({ account: old });
  w.save.start();
  await wait(300);
  assert.deepEqual(w.adopted, [9]);
  assert.deepEqual(w.local(), old);
  assert.equal(w.writes, 0);
});

test("a brand-new player writes nothing until they do something", async () => {
  const w = world();
  w.save.start();
  await wait(300);
  assert.equal(w.writes, 0);
  assert.equal(w.save.state.level, 1);
});

test("further along beats newer", async () => {
  const w = world({ device: old, account: { level: 1, bag: [], at: 999 } });
  w.save.start();
  await wait(300);
  assert.equal(w.account.level, 9);
  assert.deepEqual(w.adopted, []);
});

test("at the same point, newer wins", async () => {
  const w = world({ device: old, account: { level: 9, bag: ["b"], at: 200 } });
  w.save.start();
  await wait(300);
  assert.deepEqual(w.save.state.bag, ["b"]);
});

test("nothing is written before the account has answered", async () => {
  const w = world({ device: old, account: { level: 30, bag: [], at: 5 }, silent: true });
  w.save.start();
  w.save.change({ level: 10 });
  await wait(900);
  assert.equal(w.writes, 0);
  assert.equal(w.account.level, 30);
  assert.equal(w.local().level, 10);
});

test("a burst is one write, never two at once", async () => {
  const w = world({ device: old });
  w.save.start();
  await wait(300);
  w.writes = 0;
  for (let i = 10; i < 20; i++) w.save.change({ level: i });
  await wait(800);
  assert.equal(w.writes, 1);
  assert.equal(w.account.level, 19);
  assert.equal(w.overlaps, 0);
});

test("a change during a write is sent after it", async () => {
  const w = world({ device: old });
  w.save.start();
  await wait(300);
  w.save.change({ level: 10 });
  w.leave();
  w.save.change({ level: 11 });
  await until(() => w.account.level === 11);
  assert.equal(w.account.level, 11);
  assert.equal(w.overlaps, 0);
});

test("a failed write says so and is tried again", async () => {
  const w = world({ device: old });
  w.save.start();
  await wait(300);
  w.fail = 1;
  w.save.change({ level: 10 });
  await until(() => /catch up/.test(w.last()));
  assert.match(w.last(), /catch up/);
  await until(() => /Saved to/.test(w.last()));
  assert.equal(w.account.level, 10);
  assert.match(w.last(), /Saved to/);
});

test("leaving the page sends at once", async () => {
  const w = world({ device: old });
  w.save.start();
  await wait(300);
  w.save.change({ level: 10 });
  w.leave();
  await until(() => w.account.level === 10);
  assert.equal(w.account.level, 10);
});

test("another device waits while the player is busy", async () => {
  const w = world({ device: old });
  w.save.start();
  await wait(300);
  w.busy = true;
  w.elsewhere({ level: 12, bag: [], at: 300 });
  assert.deepEqual(w.adopted, []);
  w.busy = false;
  w.save.settle();
  assert.deepEqual(w.adopted, [12]);
});

test("broken saves are ignored, on the device and in the account", async () => {
  for (const junk of ["{oops", "null", '"x"', { level: "x" }, { level: 3 }]) {
    const w = world({ device: junk, account: { bag: 4 } });
    w.save.start();
    await wait(300);
    assert.equal(w.save.state.level, 1);
    assert.deepEqual(w.adopted, []);
  }
});

test("signed out it still saves here", async () => {
  const w = world({ device: old, out: true });
  w.save.start();
  w.save.change({ level: 10 });
  await wait(20);
  assert.equal(w.local().level, 10);
  assert.match(w.last(), /this device only/);
});

test("losing the account says so", async () => {
  const w = world({ device: old });
  w.save.start();
  await wait(300);
  w.breakConnection();
  assert.match(w.last(), /Can't reach/);
});

test("a device that slept while another got further doesn't write over it", async () => {
  const w = world({ device: old });
  w.save.start();
  await wait(300);
  w.writes = 0;
  w.account = { level: 20, bag: ["far"], at: 500 };
  w.save.change({ level: 10 });
  await wait(900);
  assert.equal(w.writes, 0);
  assert.equal(w.account.level, 20);
  assert.equal(w.save.state.level, 20);
  assert.deepEqual(w.adopted, [20]);
});

test("if the account falls behind this device, this device puts it right", async () => {
  const w = world({ device: old });
  w.save.start();
  await wait(300);
  w.elsewhere({ level: 3, bag: [], at: 900 });
  await wait(900);
  assert.equal(w.account.level, 9);
  assert.equal(w.save.state.level, 9);
  assert.equal(w.overlaps, 0);
});

test("a page without get still saves", async () => {
  const w = world({ device: old });
  const { use } = w.window.claude;
  w.window.claude.use = async (name) => {
    const part = await use(name);
    return name === "db" ? { doc: (path) => ({ ...part.doc(path), get: undefined }) } : part;
  };
  w.save.start();
  await wait(300);
  assert.deepEqual(w.account, old);
});

test("a copy from before saves had a time counts as played, and goes up", async () => {
  const early = { level: 9, bag: ["a"] };
  const w = world({ device: early });
  w.save.start();
  await wait(300);
  assert.equal(w.account?.level, 9);
  assert.equal(w.writes, 1);
  const other = world({ device: early, account: { ...early, bag: ["b"], at: 50 } });
  other.save.start();
  await wait(300);
  assert.deepEqual(other.save.state.bag, ["b"]);
});
