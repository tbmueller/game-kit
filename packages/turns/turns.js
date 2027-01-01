// From game-kit, packages/turns. Undo, start over and hints for any game. The game says what a
// position is and how to find a good move; this does the rest.
//   const turns = Turns({
//     get: () => board,                        the position now, as plain JSON
//     set: (b) => { board = b; },              put a position back
//     changed: (how) => redraw(),              after "undo", "again" or "back"; optional
//     hint: {                                  the game's own strategy
//       next: (b) => move or null,             a good next move from position b, or null if b can't
//                                              be won any more
//       show: (move, back) => { ... },         point at it. back: how many moves were taken back to
//                                              get there. move is null when the hint should go away
//     },
//     limit: 300,                              how many steps can be taken back at most
//   });
//   turns.mark()          just before the player changes the position, or turns.mark(before) just
//                         after, with the position it was
//   turns.undo()          turns.again(start)          turns.ask()          each says whether it did anything
//   turns.clear()         a new level          turns.past / turns.load(list)          to keep the
//                         undo steps with a save
//   turns.bind({ undo, again, hint }, () => start)          buttons, plus Ctrl or Cmd and Z, which
//     does what the undo button does. Call turns.refresh() after every redraw
// If the position can't be won, asking for a hint goes back to the last one that could, so a hint
// never leaves the player stuck.
window.Turns = ({ get, set, changed = () => {}, hint, limit = 300 }) => {
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let past = [];
  let pointing = false; // is a hint on the screen?
  let buttons = {};
  let start = null;

  const hideHint = () => {
    if (!pointing) return;
    pointing = false;
    hint.show(null, 0);
  };

  // A good move from here, or from the last position that can still be won.
  const findMove = () => {
    let move = hint.next(get()) ?? null;
    let back = 0;
    while (move === null && back < past.length) {
      back += 1;
      move = hint.next(copy(past.at(-back))) ?? null;
    }
    return { move, back };
  };

  const isUndoKey = (event) =>
    (event.ctrlKey || event.metaKey) &&
    !event.shiftKey &&
    event.key.toLowerCase() === "z" &&
    !event.target?.closest?.("input, textarea");

  const turns = {
    get past() {
      return past;
    },
    load(list) {
      past = Array.isArray(list) ? copy(list).slice(-limit) : [];
    },
    clear() {
      past = [];
      hideHint();
    },
    mark(before = get()) {
      past.push(copy(before));
      if (past.length > limit) past.shift();
      hideHint();
    },
    undo() {
      if (!past.length) return false;
      set(past.pop());
      hideHint();
      changed("undo");
      return true;
    },
    again(from) {
      if (same(get(), from)) return false;
      turns.mark();
      set(copy(from));
      changed("again");
      return true;
    },
    ask() {
      const { move, back } = findMove();
      if (move === null) return false;
      if (back) {
        set(past.at(-back));
        past.length -= back;
        changed("back");
      }
      pointing = true;
      hint.show(move, back);
      return true;
    },
    bind({ undo, again, hint: ask }, from) {
      buttons = { undo, again };
      start = from;
      if (undo) undo.onclick = () => turns.undo();
      again.onclick = () => turns.again(start());
      ask.onclick = () => turns.ask();
      document.addEventListener("keydown", (event) => {
        // what the button does, also when the game has put something else on it
        if (isUndoKey(event) && undo?.onclick()) event.preventDefault();
      });
      turns.refresh();
    },
    refresh() {
      if (buttons.undo) buttons.undo.disabled = !past.length;
      if (buttons.again) buttons.again.disabled = same(get(), start());
    },
  };

  return turns;
};
