// From game-kit, packages/save. Keeps a player's progress in the browser and in their Claude
// account, so it follows them between devices.
//   const save = Save({
//     key: "my-game",                          name of the browser copy; never change it once
//                                              people have played
//     first: { level: 1 },                     what a new player starts with; plain JSON
//     sane: (s) => s.level >= 1,               is this a usable save? Checked on everything that is read
//     further: (a, b) => a.level - b.level,    above 0 if a has got further than b. Ties go to the newer one
//     adopt: (s) => { ... },                   another device got further: show s
//     note: (text) => { ... },                 where it is being saved, in words
//     busy: () => false,                       optional: true while adopting would interrupt. Then
//                                              call save.settle() when it's over
//   });
//   save.state                the progress now (read only)
//   save.change({ level: 2 })  on every real change by the player, and never on load
//   save.start()              once the page is ready for adopt()
// The page needs the artifact capabilities { db: {}, user: {} }. Without them, or signed out, it
// saves in the browser only.
// Three rules it lives by: nothing is written before the account's own copy has been read, one
// write runs at a time, and right before a write it looks again, because a phone that slept may not
// know yet that the laptop got further.
window.Save = ({ key, first, sane, further, adopt, note = () => {}, busy = () => false }) => {
  const HERE = "Saving on this device only.";
  const DONE = "Saved to your Claude account.";
  const SOON = 700; // milliseconds; changes that come close together go up in one write
  const RETRY = 8000;
  const TRY_AGAIN = ["unavailable", "resource_exhausted"]; // the account's errors that pass by themselves

  let account = null; // where the progress lies there, once we know who is playing
  let heard = false; // has the account said what it has? Before that nothing is written
  let sending = false;
  let unsent = false;
  let timer = 0;
  let waiting = null; // progress from another device, for when the page isn't busy any more

  const copy = (value) => JSON.parse(JSON.stringify(value));

  const usable = (save) => {
    try {
      return !!save && typeof save === "object" && !!sane(save);
    } catch {
      return false; // sane() tripped over something it never expected
    }
  };

  const ahead = (a, b) => further(a, b) || (a.at || 0) - (b.at || 0);

  let state = { ...copy(first), at: 0 };
  try {
    const kept = JSON.parse(localStorage.getItem(key));
    // without a time it is from an early version: played, and older than all others
    if (usable(kept)) state = { ...state, ...kept, at: kept.at || 1 };
  } catch {
    // no storage here, or something unreadable in it: a new player
  }

  const keepHere = () => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // storage is full or forbidden: the game goes on, and the account still gets it
    }
  };

  const take = (save) => {
    if (busy()) {
      waiting = save;
      return;
    }
    waiting = null;
    state = { ...copy(first), ...copy(save) };
    keepHere();
    adopt(state);
  };

  const sendIn = (delay) => {
    unsent = true;
    clearTimeout(timer);
    timer = setTimeout(send, delay);
  };

  async function send() {
    if (!account || !heard || sending || !unsent) return;
    sending = true;
    unsent = false;
    let again = 0;
    try {
      const snap = await account.get?.();
      const theirs = snap?.data();
      if (snap?.exists && usable(theirs) && ahead(theirs, state) > 0) take(theirs);
      else await account.set(copy(state));
      note(DONE);
      if (unsent) again = 100;
    } catch (error) {
      unsent = true;
      note("Saved on this device. Your account will catch up.");
      if (TRY_AGAIN.includes(error?.code)) again = RETRY;
    }
    sending = false;
    if (again) sendIn(again);
  }

  // The account says what it has: at the start, and whenever another device wrote.
  function hear(snap) {
    const theirs = snap.data();
    const good = snap.exists && usable(theirs);
    if (good && ahead(theirs, state) > 0) take(theirs);
    if (snap.metadata.fromCache) return;

    const played = state.at > 0; // a player who has done nothing yet has nothing to send
    if (heard) {
      if (played && !sending && good && ahead(state, theirs) > 0) sendIn(SOON);
      return;
    }
    heard = true;
    if (played && (!good || ahead(state, theirs) > 0)) sendIn(0);
    else note(DONE);
  }

  const lose = () => {
    account = null;
    heard = false;
    note("Can't reach your account, so saving on this device only.");
  };

  async function start() {
    note(HERE);
    try {
      const [db, user] = await Promise.all([
        window.claude?.use?.("db"),
        window.claude?.use?.("user"),
      ]);
      const id = db && user && (await user.id());
      if (!id) return;
      account = db.doc(`data/users/${id}/progress`);
      account.onSnapshot(hear, lose);
    } catch {
      account = null; // signed out, or a page without these capabilities: the browser's copy is enough
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || !unsent) return;
    clearTimeout(timer);
    send();
  });

  return {
    get state() {
      return state;
    },
    change(part) {
      state = { ...state, ...part, at: Math.max(Date.now(), (state.at || 0) + 1) };
      keepHere();
      sendIn(SOON);
    },
    settle() {
      if (!waiting || busy()) return;
      const save = waiting;
      waiting = null;
      if (ahead(save, state) > 0) take(save);
    },
    start,
  };
};
