// From game-kit, packages/testing. Looks at every single frame of an animation, for what an eye
// sees and a picture misses: a thing that is gone for one frame, jumps, or changes size at once.
//   film.spy(Art, "moth", (g, x, y, size) => ({ x, y, size }))        note what every call draws;
//     return null for what doesn't count
//   film.spy(CanvasRenderingContext2D.prototype, "drawImage", function (q, x, y, w) { ... })
//     `this` is the canvas context
//   film.start(); ... play ...; const r = film.stop()                 r.frames, and of all frames:
//     r.few and r.many things in one, r.hop the furthest move, r.grow the biggest change of size
// Then check  r.few === r.many  and that hop and grow stay small. Always try such a check on a
// version with the fault, too: it has to fail there.
window.film = (() => {
  const request = window.requestAnimationFrame;
  let frames = null; // while filming: for every frame, the things that were drawn in it
  let undoSpies = [];

  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const nearest = (thing, others) =>
    others.reduce((best, other) => (distance(thing, other) < distance(thing, best) ? other : best));

  const steady = (frames) => {
    const counts = frames.map((things) => things.length);
    let hop = 0;
    let grow = 0;
    for (let i = 1; i < frames.length; i++) {
      const before = frames[i - 1];
      if (!before.length) continue;
      for (const thing of frames[i]) {
        const was = nearest(thing, before);
        hop = Math.max(hop, distance(thing, was));
        grow = Math.max(grow, Math.abs((thing.size ?? 0) - (was.size ?? 0)));
      }
    }
    return {
      frames,
      few: counts.length ? Math.min(...counts) : 0,
      many: counts.length ? Math.max(...counts) : 0,
      hop,
      grow,
    };
  };

  return {
    steady,
    spy(owner, method, see) {
      const real = owner[method];
      undoSpies.push(() => {
        owner[method] = real;
      });
      owner[method] = function (...args) {
        const thing = frames && see.apply(this, args);
        if (thing) frames.at(-1)?.push(thing);
        return real.apply(this, args);
      };
    },
    start() {
      frames = [];
      window.requestAnimationFrame = (draw) =>
        request.call(window, (time) => {
          frames?.push([]);
          draw(time);
        });
    },
    stop() {
      const result = steady(frames || []);
      frames = null;
      window.requestAnimationFrame = request;
      for (const undo of undoSpies) undo();
      undoSpies = [];
      return result;
    },
  };
})();
