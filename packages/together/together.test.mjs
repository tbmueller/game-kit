import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const code = readFileSync(new URL("together.js", import.meta.url), "utf8");
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
// waits for a thing and not for a time: a slow computer needs longer
const until = async (is) => {
  for (let i = 0; i < 1000 && !is(); i++) await wait(5);
};
const copy = (value) => JSON.parse(JSON.stringify(value));

// A made-up game: a list of numbers, each with who added it. ["add", 3] adds one, once.
const rule = (position, me, [, number]) => {
  if (position.list.some((entry) => entry.number === number)) return null;
  return { p: { who: me, list: [...position.list, { by: me, number }] }, moves: [number] };
};
const numbersOf = (position) => position.list.map((entry) => entry.number);
const EMPTY = { who: null, list: [] };

// The server, with the player "a" and a friend "b".
function makeServer() {
  const server = {
    p: EMPTY,
    rev: 1,
    pic: "x",
    news: 2,
    down: false,
    gone: false,
    losesAnswer: false, // the next acts arrive, but not the answer to them
    received: [], // how many acts came at a time
  };
  const view = () => {
    if (server.gone) return { none: true };
    const { pic, p, rev, news } = server;
    return copy({ id: "w", name: "Wren", me: "a", pic, p, rev, news, lit: [] });
  };
  const put = (who, act) => {
    const result = rule(server.p, who, act);
    if (!result) return;
    server.p = result.p;
    server.rev += 1;
  };
  const checkConnection = () => {
    if (server.down) throw new Error("down");
  };

  const net = {
    list: async () => ({ friends: [{ id: "w" }] }),
    see: async (id, rev) => {
      checkConnection();
      return rev === server.rev && !server.gone ? { same: true } : view();
    },
    begin: async (id, pic) => {
      Object.assign(server, { pic, p: EMPTY, rev: server.rev + 1 });
      return view();
    },
    play: async (id, pic, acts) => {
      checkConnection();
      server.received.push(acts.length);
      if (pic === server.pic) for (const act of acts) put("a", act);
      if (server.losesAnswer) {
        server.losesAnswer = false;
        throw new Error("the answer was lost");
      }
      await wait(5);
      return view();
    },
    seen: async () => {
      server.news = 0;
    },
    page() {},
  };
  return { server, net, friendAdds: (number) => put("b", ["add", number]) };
}

function table() {
  const { server, net, friendAdds } = makeServer();
  const said = [];
  const listeners = {};
  let later = []; // what waits for longer than a second

  const page = {
    window: {},
    document: { hidden: false, addEventListener() {} },
    addEventListener: (event, listener) => {
      listeners[event] = listener;
    },
    setInterval: () => 0,
    setTimeout: (then, ms) => (ms >= 1000 ? later.push(then) : setTimeout(then, ms)),
    clearTimeout: () => {
      later = [];
    },
  };
  new Function(...Object.keys(page), code)(...Object.values(page));

  const both = page.window.Together({
    net,
    most: 3,
    act: (at, position, act) => rule(position, at.me, act),
    same: (one, other) => JSON.stringify(one) === JSON.stringify(other),
    steps: (at, before, after) => {
      const [old, now] = [numbersOf(before), numbersOf(after)];
      return old.every((number, i) => number === now[i]) ? now.slice(old.length) : null;
    },
    open: (at) => said.push(["open", at.pic, at.news]),
    moved: (moves, name) => said.push(["moved", moves, name]),
    lost: (text, name) => said.push(["lost", text, name]),
    listed: (friends) => said.push(["listed", friends.length]),
  });

  return {
    server,
    both,
    said,
    friendAdds,
    look: async () => {
      listeners.focus();
      await wait(20);
    },
    passTime: () => {
      const due = later;
      later = [];
      for (const then of due) then();
    },
  };
}

test("an act counts at once, and all are sent, some at a time", async () => {
  const t = table();
  assert.equal(await t.both.enter("w"), true);
  assert.deepEqual(t.said[0], ["open", "x", 2]);
  assert.equal(t.server.news, 0);
  for (const number of [1, 2, 3, 4, 5]) assert.equal(t.both.act(["add", number]), true);
  assert.equal(t.both.at.p.list.length, 5);
  assert.equal(t.both.act(["add", 5]), false);
  await until(() => t.both.at.line.length === 0);
  assert.equal(t.server.p.list.length, 5);
  assert.deepEqual(t.server.received, [1, 3, 1]);
  assert.equal(t.both.at.line.length, 0);
});

test("what the friend does is told with the name, and both at once lose nothing", async () => {
  const t = table();
  await t.both.enter("w");
  t.friendAdds(7);
  await t.look();
  assert.deepEqual(t.said.at(-1), ["moved", [7], "Wren"]);
  t.friendAdds(8);
  t.both.act(["add", 1]);
  await until(() => t.server.p.list.length === 3 && t.both.at.line.length === 0);
  assert.deepEqual(numbersOf(t.server.p).sort(), [1, 7, 8]);
  assert.deepEqual(t.both.at.p, t.server.p);
});

test("without a connection it goes on, and what got through without an answer counts once", async () => {
  const t = table();
  await t.both.enter("w");
  t.server.down = true;
  t.both.act(["add", 1]);
  await until(() => t.both.at.off);
  assert.equal(t.both.at.off, true);
  assert.equal(t.both.at.p.list.length, 1);
  t.server.down = false;
  t.server.losesAnswer = true;
  t.passTime();
  await until(() => t.server.p.list.length === 1);
  await wait(20);
  assert.equal(t.server.p.list.length, 1);
  assert.equal(t.both.at.line.length, 1);
  t.passTime();
  await until(() => t.both.at.line.length === 0);
  assert.equal(t.server.p.list.length, 1);
  assert.equal(t.both.at.line.length, 0);
  assert.equal(t.both.at.off, false);
});

test("another picture opens by itself, and when the friend is gone it says so", async () => {
  const t = table();
  await t.both.enter("w");
  t.server.pic = "y";
  t.server.rev += 1;
  await t.look();
  assert.equal(t.said.at(-1)[1], "y");
  t.server.gone = true;
  await t.look();
  assert.equal(t.both.at, null);
  const [, text, name] = t.said.find(([what]) => what === "lost");
  assert.ok(text.startsWith("Wren's"));
  assert.equal(name, "Wren");
  assert.equal(await t.both.enter("w"), false);
});

test("a new one waits until the old line is sent", async () => {
  const t = table();
  await t.both.enter("w");
  t.both.act(["add", 1]);
  assert.equal(await t.both.begin("w", "z"), true);
  assert.deepEqual(t.server.received, [1]);
  assert.equal(t.both.at.pic, "z");
  assert.equal(t.both.at.p.list.length, 0);
});
