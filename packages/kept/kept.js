// From game-kit, packages/kept. Keeps the half-done level, so it goes on where the player was.
//   const kept = Kept({ key: "my-game-table", fair: (q) => q.n === n && ... });     fair: is this a
//     position the game could really have? Everything that is read is checked, also after the
//     levels have changed
//   kept.put({ n, board })       after every move of the player, never on load. kept.put(null) when
//                                the level is over
//   kept.get()                   the position, or null
// By itself it keeps it in this browser. To let it follow the player to other devices, give it a
// place in the progress instead of a key (it is one string there, or null):
//   box: { get: () => save.state.half, set: (half) => save.change({ half }) }
// Then a player who starts another level needs  save.change({ n, half: null }) , and adopt() has to
// show kept.get() too, also when the level is the same.
window.Kept = ({ key, fair, box }) => {
  const browser = {
    get: () => localStorage.getItem(key),
    set: (text) => (text === null ? localStorage.removeItem(key) : localStorage.setItem(key, text)),
  };
  const place = box || browser;

  return {
    put(position) {
      try {
        const text = position === null ? null : JSON.stringify(position);
        if (text !== (place.get() ?? null)) place.set(text);
      } catch {
        // storage is full or forbidden: then a reload starts the level anew, and that is all
      }
    },
    get() {
      try {
        const position = JSON.parse(place.get() ?? null);
        return position && fair(position) ? position : null;
      } catch {
        return null; // no storage, unreadable, or so odd that fair() tripped over it
      }
    },
  };
};
