// From game-kit, packages/squares. The outline of a shape made of squares, as one line with round
// corners.
//   Squares.path(Squares.loops([[0, 0], [1, 0], [1, 1]]), 40, 5)     a Path2D, 40 pixels a square,
//     corners of 5. A last number makes it that much smaller all round
(() => {
  // Every side of a square with no neighbor there, as [from, to], with the shape on the right hand
  // side. By the corner it begins at.
  function sides(cells) {
    const taken = new Set(cells.map(String));
    const isTaken = (x, y) => taken.has(`${x},${y}`);
    const byCorner = {};
    const add = (from, to) => {
      byCorner[from] ||= [];
      byCorner[from].push([from, to]);
    };
    for (const [x, y] of cells) {
      if (!isTaken(x, y - 1)) add([x, y], [x + 1, y]);
      if (!isTaken(x + 1, y)) add([x + 1, y], [x + 1, y + 1]);
      if (!isTaken(x, y + 1)) add([x + 1, y + 1], [x, y + 1]);
      if (!isTaken(x - 1, y)) add([x, y + 1], [x, y]);
    }
    return byCorner;
  }

  // Where two squares touch at a corner only, two sides go on from it. The one that turns right
  // stays with the square we came along.
  function takeNext(side, candidates) {
    const [[x0, y0], [x1, y1]] = side;
    const turnsRight = ([from, to]) =>
      (x1 - x0) * (to[1] - from[1]) - (y1 - y0) * (to[0] - from[0]) > 0;
    const index = candidates.length > 1 ? candidates.findIndex(turnsRight) : 0;
    return candidates.splice(Math.max(0, index), 1)[0];
  }

  const isCorner = (point, i, line) => {
    const before = line.at(i - 1);
    const after = line[(i + 1) % line.length];
    return (
      (point[0] - before[0]) * (after[1] - point[1]) !==
      (point[1] - before[1]) * (after[0] - point[0])
    );
  };

  function loops(cells) {
    const byCorner = sides(cells);
    const found = [];
    for (const corner of Object.keys(byCorner))
      while (byCorner[corner].length) {
        let side = byCorner[corner].pop();
        const line = [side[0]];
        const begin = String(side[0]);
        while (String(side[1]) !== begin) {
          side = takeNext(side, byCorner[side[1]]);
          line.push(side[0]);
        }
        found.push(line.filter(isCorner));
      }
    return found;
  }

  const direction = (from, to) => [Math.sign(to[0] - from[0]), Math.sign(to[1] - from[1])];

  // The corners in pixels, moved inwards by inset.
  const scaled = (loop, unit, inset) =>
    loop.map((point, i) => {
      const arriving = direction(loop.at(i - 1), point);
      const leaving = direction(point, loop[(i + 1) % loop.length]);
      return [
        point[0] * unit + (-arriving[1] - leaving[1]) * inset,
        point[1] * unit + (arriving[0] + leaving[0]) * inset,
      ];
    });

  function path(outlines, unit, radius = 0, inset = 0) {
    const whole = new Path2D();
    for (const loop of outlines) {
      const corners = scaled(loop, unit, inset);
      const first = corners[0];
      const last = corners.at(-1);
      whole.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
      corners.forEach((corner, i) =>
        whole.arcTo(...corner, ...corners[(i + 1) % corners.length], radius),
      );
      whole.closePath();
    }
    return whole;
  }

  window.Squares = { loops, path };
})();
