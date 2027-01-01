// From game-kit, packages/together. One game for two friends, each on their own device. The server
// has the true position. Here every act counts at once, waits in a line to be sent, and is played
// again on top of whatever comes back.
//   const both = Together({
//     net,                            the server:
//                                       list()                { friends: [{ id, name, news, ... }] }
//                                       see(id, rev), begin(id, pic), play(id, pic, acts)
//                                                             { me, name, pic, p, rev, news, lit },
//                                                             { same } if nothing is new, { none } if
//                                                             there is nothing together or no friend
//                                                             any more
//                                       seen(id), page()
//     act: (at, p, a) => { ... },     the game's rules: { p, moves } for what act a (a short list) of
//                                     at.me makes of position p. Null if it doesn't fit (any more).
//                                     The server needs the same rules
//     same: (p, q) => true,           are two positions the same?
//     steps: (at, old, p) => moves,   what the friend did between the two, to be shown; null if it
//                                     can't be told. p.who says who did something last, "a" or "b"
//     open: (at) => { ... },          another game with somebody is there now, in at: { id, name, me,
//                                     them, pic, p, rev, news, lit, off }. off: no connection just now
//     moved: (moves, name) => {},     something happened; moves is null if it should just be shown.
//                                     name: it was the friend
//     lost: (text, name) => { ... },  it is gone, because the friendship is. name: the friend's
//     listed: (friends) => { ... },
//     most: 50,                       how many acts are sent at once. The server must take that many
//   });
//   both.act(a)                       did it do anything?
//   both.at                           the game that is open, or null
//   both.enter(id)                    false: they have nothing together yet
//   both.begin(id, pic)   both.leave()   both.list()   both.friends   both.page()
// It asks the server every 4 seconds, and rests 10 minutes after the last touch, so that a
// forgotten page doesn't keep a database awake.
window.Together = ({ net, act: rule, same, steps, open, moved, lost, listed, most = 50 }) => {
  const EVERY = 4000; // milliseconds
  const REST = 600_000;
  let at = null;
  let friends = [];
  let touched = Date.now();
  let timer = 0;

  const list = async () => {
    try {
      friends = (await net.list()).friends;
      listed(friends);
    } catch {
      // no connection: the list from before stays, and it is asked for again at the next visit
    }
  };

  // said again at every try, as the player may have read something else meanwhile
  const goOffline = () => {
    at.off = true;
    moved([], null);
  };

  const goOnline = () => {
    if (!at.off) return;
    at.off = false;
    moved([], null);
  };

  // An answer of the server.
  function receive(answer) {
    if (!at) return;
    if (answer.none) {
      const { name } = at;
      leave();
      lost(`${name}'s picture isn't there any more.`, name);
      list();
      return;
    }
    if (answer.same || answer.rev < at.rev) return;
    if (answer.pic !== at.pic) {
      show(answer);
      return;
    }
    const before = at.p;
    const byFriend = answer.p.who !== at.me;
    const after = at.line.reduce((p, a) => rule(at, p, a)?.p || p, answer.p);
    Object.assign(at, { rev: answer.rev, name: answer.name, lit: answer.lit, p: after });
    if (same(before, after)) {
      moved([], null);
      return;
    }
    const canBeTold = byFriend && !at.line.length;
    moved(canBeTold ? steps(at, before, after) : null, byFriend ? at.name : null);
  }

  function show({ id, name, me, pic, p, rev, news, lit }) {
    const them = me === "a" ? "b" : "a";
    at = { id, name, me, them, pic, p, rev, news, lit, line: [], busy: false, off: false };
    touched = Date.now();
    open(at);
    if (news) net.seen(id).catch(() => {}); // then the friend's news are told once more, no harm
  }

  function leave() {
    at = null;
    clearTimeout(timer);
  }

  // Sends what waits in the line. The player may open another game meanwhile, so what comes back
  // only counts if this one is still open.
  async function sendLine() {
    const game = at;
    if (!game || game.busy || !game.line.length) return;
    game.busy = true;
    clearTimeout(timer);
    let failed = false;
    const part = game.line.slice(0, most);
    try {
      const answer = await net.play(game.id, game.pic, part);
      if (at !== game) return;
      game.line.splice(0, part.length);
      goOnline();
      receive(answer);
    } catch {
      failed = true;
      if (at === game) goOffline();
    }
    game.busy = false;
    if (at !== game || !game.line.length) return;
    if (failed) timer = setTimeout(sendLine, EVERY);
    else sendLine();
  }

  const act = (a) => {
    const result = at && rule(at, at.p, a);
    if (!result) return false;
    touched = Date.now();
    at.news = 0;
    at.p = result.p;
    at.line.push(a);
    moved(result.moves, null);
    sendLine();
    return true;
  };

  const ask = async () => {
    const game = at;
    if (!game || game.busy || game.line.length || document.hidden) return;
    game.busy = true;
    try {
      const answer = await net.see(game.id, game.rev);
      game.busy = false;
      if (at === game && !game.line.length) receive(answer);
      if (at === game) goOnline();
    } catch {
      if (at === game) goOffline();
    }
    game.busy = false;
    sendLine();
  };

  const comeBack = () => {
    if (document.hidden) return;
    touched = Date.now();
    if (at) ask();
    else list();
  };

  const touch = () => {
    touched = Date.now();
  };

  setInterval(() => {
    if (at && Date.now() - touched < REST) ask();
  }, EVERY);
  addEventListener("focus", comeBack);
  addEventListener("online", comeBack);
  document.addEventListener("visibilitychange", comeBack);
  addEventListener("pointerdown", touch, true);
  addEventListener("keydown", touch, true);

  return {
    get at() {
      return at;
    },
    get friends() {
      return friends;
    },
    list,
    leave,
    act,
    page: () => net.page(),
    async enter(id) {
      const answer = await net.see(id);
      if (answer.none || !answer.pic) return false;
      show(answer);
      return true;
    },
    async begin(id, pic) {
      const isSending = () => at?.id === id && at.line.length > 0;
      for (let i = 0; i < 50 && isSending(); i++) await new Promise((r) => setTimeout(r, 100));
      if (isSending()) throw new Error("offline");
      // the friend may have begun another one a moment ago: then it is that one
      const answer = await net.begin(id, pic);
      if (answer.none) return false;
      show(answer);
      return true;
    },
  };
};
