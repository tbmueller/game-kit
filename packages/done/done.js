// From game-kit, packages/done. Which levels are finished, by number from 1, and the rule that two
// devices' finished levels are put together, never swapped.
//   const mine = Done({ count: 60 });
//   mine.has(7)            is level 7 finished?
//   mine.list              all finished ones, in order
//   mine.all               is nothing left?
//   mine.add(7)            finished now
//   mine.later(7)          the next one after 7 that isn't finished, going round; 7 itself if none is
//   mine.join(list)        puts another device's list together with this one. True if this one had
//                          some that the other lacks: then save the joined list
// For the progress itself, about lists that may come from anywhere:
//   mine.fair(list)        could this be such a list?
//   mine.further(a, b)     above 0 if a has some that b lacks; below 0 if only b has
//   mine.extra(a, b)       how many a has that b lacks
// With a progress keeper that has sane, further and adopt:
//   sane: (v) => mine.fair(v.done),
//   further: (a, b) => mine.further(a.done, b.done),
//   adopt(v) {
//     const more = mine.join(v.done);
//     ...show v...
//     if (more) save.change({ done: mine.list });
//   }
window.Done = ({ count }) => {
  let list = [];
  const tidy = (levels) => [...new Set(levels)].sort((a, b) => a - b);
  const extra = (a, b) => a.filter((level) => !b.includes(level)).length;

  return {
    get list() {
      return [...list];
    },
    get all() {
      return list.length >= count;
    },
    has: (level) => list.includes(level),
    add(level) {
      list = tidy([...list, level]);
    },
    later(level) {
      for (let i = 0; i < count; i++) {
        const next = ((level + i) % count) + 1;
        if (!list.includes(next)) return next;
      }
      return level;
    },
    join(other) {
      list = tidy([...other, ...list]);
      return list.length > new Set(other).size;
    },
    fair: (levels) =>
      Array.isArray(levels) &&
      levels.every((level) => Number.isInteger(level) && level >= 1 && level <= count),
    extra,
    further: (a, b) => extra(a, b) || 0 - extra(b, a),
  };
};
