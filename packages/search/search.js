// From game-kit, packages/search. Finds a way from a position to the end: for hints, and to prove
// that a level can be finished. Works in Node too.
//   Search.way({
//     start: position,                         where to begin; anything you like
//     won: (p) => ...,                         is this the end?
//     moves: (p) => [m, ...],                  what can be done there
//     step: (p, m) => next position,           or null if that isn't allowed after all. It must not change p
//     key: (p) => "text",                      the same text for positions that are as good as the same
//     cost: (p) => whole number,               optional: about how far it still is, 0 or more.
//                                              Positions with a low cost and few moves are tried
//                                              first
//     budget: 20000,                           how many positions to look at before giving up
//   })
// Gives the list of moves; null if there is surely no way; undefined if it gave up. The way is a
// good one, not always the shortest.
//   Search.random(7)              () => 0 to 1, the same numbers every time
//                                 Search.shuffle(list, rnd)    in place
(() => {
  function way({ start, won, moves, step, key, cost = () => 0, budget = 20000 }) {
    if (won(start)) return [];
    const seen = new Set([key(start)]);
    const queue = []; // by moves made plus cost: a stack of nodes for each number
    let lowest = 0;

    const add = (node) => {
      const rank = node.made + cost(node.position);
      queue[rank] ||= [];
      queue[rank].push(node);
      lowest = Math.min(lowest, rank);
    };

    const take = () => {
      while (lowest < queue.length && !queue[lowest]?.length) lowest += 1;
      return queue[lowest]?.pop();
    };

    const movesTo = (node) => {
      const path = [];
      for (let at = node; at.from; at = at.from) path.unshift(at.move);
      return path;
    };

    add({ position: start, made: 0 });
    for (let looked = 0; ; looked++) {
      const node = take();
      if (!node) return null;
      if (looked >= budget) return undefined;
      for (const move of moves(node.position)) {
        const position = step(node.position, move);
        if (position === null) continue;
        const name = key(position);
        if (seen.has(name)) continue;
        seen.add(name);
        const next = { position, made: node.made + 1, move, from: node };
        if (won(position)) return movesTo(next);
        add(next);
      }
    }
  }

  // mulberry32
  const random = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const shuffle = (list, rnd) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };

  globalThis.Search = { way, random, shuffle };
})();
