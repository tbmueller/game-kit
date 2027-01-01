// From game-kit, packages/ink. The small words for drawing on a canvas.
//   Ink.sheet(60, 80, (g) => {...}, 3)       a canvas drawn once, then stamped: three times as sharp
//                                            as its size, which stays in .w and .h. Without a
//                                            drawing it is an empty canvas
//   Ink.shape(g, "M0 0h9v9z", fill, line, 2) fills and outlines a path and gives it back
//   Ink.inside(g, path, () => {...})         paints only within it
//   Ink.cloud(g, x, y, rx, ry, 17, 3)        begins a path with a bumpy edge: fur, clouds. Ink.box
//                                            begins one with round corners
//   Ink.dot(g, x, y, 4, "#ffffff")           a filled circle
//   g.fillStyle = Ink.stops(g.createLinearGradient(0, 0, 0, 9), [[0, "#000000"], [1, "#ffffff"]])
//                                            puts the colors into a gradient and gives it back
//   Ink.outline(points), Ink.trail(points)   a Path2D: with corners and closed, or as one smooth
//                                            stroke
//   const k = Ink.fit(canvas)                makes it as large as the window and as sharp as the
//                                            screen, at most twice (or Ink.fit(canvas, 3)); then
//                                            g.setTransform(k, 0, 0, k, 0, 0). Cheap to call before
//                                            every picture
//   Ink.mix("#ffffff", "#000000", .25)       a color between two, here a quarter of the way
//   Ink.seeded(5)                            random numbers that are the same every time, so a
//                                            drawing doesn't flicker
// Ink.seeded and Ink.mix work in Node too.
(() => {
  const TAU = Math.PI * 2;

  function sheet(width, height, draw, sharp = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * sharp));
    canvas.height = Math.max(1, Math.round(height * sharp));
    canvas.w = width;
    canvas.h = height;
    if (draw) {
      const g = canvas.getContext("2d");
      g.scale(sharp, sharp);
      g.lineJoin = "round";
      g.lineCap = "round";
      draw(g);
    }
    return canvas;
  }

  const shape = (g, d, fill, line, width = 1.6) => {
    const path = new Path2D(d);
    if (fill) {
      g.fillStyle = fill;
      g.fill(path);
    }
    if (line) {
      g.strokeStyle = line;
      g.lineWidth = width;
      g.stroke(path);
    }
    return path;
  };

  const inside = (g, path, draw) => {
    g.save();
    g.clip(path);
    draw();
    g.restore();
  };

  const box = (g, x, y, w, h, r) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };

  const cloud = (g, x, y, rx, ry, bumps, size, turn = 0) => {
    g.beginPath();
    for (let i = 0; i < bumps; i++) {
      const angle = turn + (i / bumps) * TAU;
      const bx = x + Math.cos(angle) * rx;
      const by = y + Math.sin(angle) * ry;
      g.moveTo(bx + size, by);
      g.arc(bx, by, size, 0, TAU);
    }
    g.moveTo(x + rx, y);
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
  };

  const dot = (g, x, y, r, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  };

  const stops = (gradient, colors) => {
    for (const [at, color] of colors) gradient.addColorStop(at, color);
    return gradient;
  };

  const outline = (points) => {
    const path = new Path2D();
    path.moveTo(...points[0]);
    for (const point of points.slice(1)) path.lineTo(...point);
    path.closePath();
    return path;
  };

  function trail(points) {
    const path = new Path2D();
    path.moveTo(...points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i];
      const [nextX, nextY] = points[i + 1];
      path.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
    }
    path.lineTo(...points.at(-1));
    return path;
  }

  const channels = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

  const mix = (from, to, share) => {
    const end = channels(to);
    const mixed = channels(from).map((v, i) => Math.round(v + (end[i] - v) * share));
    return "#" + mixed.map((v) => v.toString(16).padStart(2, "0")).join("");
  };

  const seeded = (seed) => () => {
    seed = (seed * 16807) % 2147483647;
    return (seed & 0xfffff) / 0x100000;
  };

  const fit = (canvas, most = 2) => {
    const sharp = Math.min(most, devicePixelRatio || 1);
    const width = Math.round(innerWidth * sharp);
    const height = Math.round(innerHeight * sharp);
    // setting a size also wipes the canvas, so only when it is another
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    return sharp;
  };

  globalThis.Ink = {
    sheet,
    shape,
    inside,
    box,
    cloud,
    dot,
    stops,
    outline,
    trail,
    mix,
    seeded,
    fit,
  };
})();
