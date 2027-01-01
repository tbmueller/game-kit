// From game-kit, packages/together. For checks only, never on a page: a made-up arcade with friends
// in it, that decides with the game's own rules. It lives through a reload, and forgets when the
// tab closes.
//   const P = Pretend({
//     friends: { w: "Wren", b: "Birch" },
//     begin: (f, ...what) => ({ pic, p }),     a new game with friend f: its name and its first
//                                              position. null: go on with the one there is
//     act: (f, who, act) => p,                 the position after one act by "a" (you) or "b" (the
//                                              friend), or nothing if the rules say no
//     news: (was, is) => 1,                    optional: how many new things a friend's acts are for you
//     row: (f) => ({ turn: true }),            optional: what the list says of a friend, more than
//                                              name, pic, news and lit
//     moved: (f) => {},                        optional: after every change, for instance to note
//                                              in f.lit what is done
//   });
//   Object.assign(window, P, { friend: (id) => P.put(id, "b", [["touch", 3]]) });
// Then in the steps: await pretend() first; begun("w", ...) begins a game with Wren, theirs("w") is
// the server's side of it, lose("w") ends the friendship, nobody() all of them, peek() is coming
// back to the tab.
// knobs: down = true (no answer), slow = 500 (ms), and counted: sent, seen, paged
window.Pretend = ({ friends, begin, act, news = () => 1, row = () => ({}), moved = () => {} }) => {
  const KEY = "pretend";
  const knobs = { down: false, slow: 0, sent: 0, seen: 0, paged: 0 };
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const newFriend = ([id, name]) => [id, { id, name, pic: null, rev: 0, news: 0, lit: [] }];
  let all =
    JSON.parse(sessionStorage.getItem(KEY)) ||
    Object.fromEntries(Object.entries(friends).map(newFriend));
  const keep = () => sessionStorage.setItem(KEY, JSON.stringify(all));

  const answer = async () => {
    if (knobs.slow) await wait(knobs.slow);
    if (knobs.down) throw new Error("down");
  };

  const view = ({ id, name, pic, p, rev, news, lit }) => ({
    id,
    name,
    me: "a",
    pic,
    p,
    rev,
    news,
    lit,
  });

  const begun = (id, ...what) => {
    const friend = all[id];
    const made = begin(friend, ...what);
    if (made) {
      Object.assign(friend, made, { rev: friend.rev + 1, news: 0 });
      keep();
    }
    return friend;
  };

  const put = (id, who, acts) => {
    const friend = all[id];
    const before = friend.p;
    for (const a of acts) friend.p = act(friend, who, a) || friend.p;
    if (friend.p !== before) {
      friend.rev += 1;
      if (who === "b") friend.news += news(before, friend.p);
      moved(friend);
    }
    keep();
  };

  const together = {
    async list() {
      await answer();
      const rows = Object.values(all).map((friend) => {
        const { id, name, pic, news, lit } = friend;
        return { id, name, pic, news, lit, ...row(friend) };
      });
      return copy({ friends: rows });
    },
    async see(id, rev) {
      await answer();
      const friend = all[id];
      if (!friend) return { none: true };
      if (friend.pic && friend.rev === rev) return { same: true };
      return copy(view(friend));
    },
    async begin(id, ...what) {
      await answer();
      return copy(all[id] ? view(begun(id, ...what)) : { none: true });
    },
    async play(id, pic, acts) {
      knobs.sent += acts.length;
      await answer();
      if (!all[id]) return { none: true };
      if (all[id].pic === pic) put(id, "a", acts);
      return copy(view(all[id]));
    },
    async seen(id) {
      knobs.seen += 1;
      if (all[id]) all[id].news = 0;
      keep();
    },
    page() {
      knobs.paged += 1;
    },
  };

  return {
    knobs,
    put,
    begun,
    theirs: (id) => all[id],
    lose: (id) => {
      delete all[id];
      keep();
    },
    nobody: () => {
      all = {};
      keep();
    },
    peek: () => window.dispatchEvent(new Event("focus")),
    pretend: async () => {
      window.claude = {
        ...window.claude,
        use: async (name) => (name === "friends" ? { together, send() {} } : null),
      };
      await window.Game.friends();
      await wait(80);
    },
  };
};
