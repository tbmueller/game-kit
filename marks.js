// From game-kit, packages/marks. Small pictures that say the same as a color, for people who can't
// tell the colors apart.
//   Marks.sign(g, "moon", x, y, 6, "#fff")     bold, readable from 5 pixels: moon ring heart flower
//                                              fan star leaf drop gem cross square bars. The size
//                                              is from the middle to the edge
//   g.fill(Marks.shapes.moon)                  finer, Path2D in a box from -10 to 10: moon star
//                                              leaf flame mushroom heart fish
(() => {
  const TAU = Math.PI * 2;
  const UP = -1.57;

  // Each about 1 in every direction, from the middle.
  const FILLED = {
    moon(g) {
      g.arc(0, 0, 1, 0.7, TAU - 0.7);
      g.quadraticCurveTo(-0.45, 0, 0.76, 0.64);
    },
    heart(g) {
      g.moveTo(0, 0.95);
      g.bezierCurveTo(-1.5, -0.1, -0.9, -1.25, 0, -0.45);
      g.bezierCurveTo(0.9, -1.25, 1.5, -0.1, 0, 0.95);
    },
    flower(g) {
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * TAU + UP;
        const x = Math.cos(angle) * 0.55;
        const y = Math.sin(angle) * 0.55;
        g.moveTo(x + 0.42, y);
        g.arc(x, y, 0.42, 0, TAU);
      }
    },
    fan(g) {
      g.moveTo(0, -0.95);
      g.lineTo(1, 0.8);
      g.lineTo(-1, 0.8);
      g.closePath();
    },
    star(g) {
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * TAU + UP;
        const far = i % 2 ? 0.45 : 1.05;
        g.lineTo(Math.cos(angle) * far, Math.sin(angle) * far);
      }
      g.closePath();
    },
    leaf(g) {
      g.moveTo(-0.9, 0.9);
      g.quadraticCurveTo(-1, -0.8, 0.95, -0.95);
      g.quadraticCurveTo(0.9, 0.9, -0.9, 0.9);
    },
    drop(g) {
      g.moveTo(0, -1.1);
      g.bezierCurveTo(1.4, 0.5, 0.7, 1, 0, 1);
      g.bezierCurveTo(-0.7, 1, -1.4, 0.5, 0, -1.1);
    },
    gem(g) {
      g.moveTo(0, -1.05);
      g.lineTo(0.85, 0);
      g.lineTo(0, 1.05);
      g.lineTo(-0.85, 0);
      g.closePath();
    },
    square(g) {
      g.rect(-0.8, -0.8, 1.6, 1.6);
    },
  };

  const DRAWN_AS_LINES = {
    ring(g) {
      g.arc(0, 0, 0.72, 0, TAU);
    },
    cross(g) {
      g.moveTo(0, -0.8);
      g.lineTo(0, 0.8);
      g.moveTo(-0.8, 0);
      g.lineTo(0.8, 0);
    },
    bars(g) {
      g.moveTo(-0.8, -0.5);
      g.lineTo(0.8, -0.5);
      g.moveTo(-0.8, 0.5);
      g.lineTo(0.8, 0.5);
    },
  };

  function sign(g, kind, x, y, r, color) {
    g.save();
    g.translate(x, y);
    g.scale(r, r);
    g.beginPath();
    if (kind in FILLED) {
      FILLED[kind](g);
      g.fillStyle = color;
      g.fill();
    } else {
      DRAWN_AS_LINES[kind](g);
      g.strokeStyle = color;
      g.lineWidth = 0.42;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.stroke();
    }
    g.restore();
  }

  const OUTLINES = {
    moon: "M3 -8.500A8.700 8.700 0 1 0 8.500 3.500A7 7 0 0 1 3 -8.500Z",
    star: "M0 -9.500C1.200 -3.500 3.500 -1.200 9.500 0C3.500 1.200 1.200 3.500 0 9.500C-1.200 3.500 -3.500 1.200 -9.500 0C-3.500 -1.200 -1.200 -3.500 0 -9.500Z",
    leaf: "M-8 8C-9.500 -3 -3 -9 9 -8.500C10 3 4 9.500 -4.500 7L-7 9.500ZM-5 5.500L4.500 -4L-3.600 6.300Z",
    flame:
      "M.5 -10C1.500 -5.500 7.500 -3 7.500 3A7.500 7 0 0 1 -7.500 3C-7.500 -.5 -5.500 -2.500 -4.500 -5C-2.800 -4 -2.300 -3 -2 -1.500C.5 -4 1 -7 .5 -10Z",
    mushroom:
      "M-9.500 0C-9 -6 -5 -9 0 -9S9 -6 9.500 0C9.500 1.500 8.500 2 7 2H3C2.800 5 3.200 6.500 4 8.500C2 9.800 -2 9.800 -4 8.500C-3.200 6.500 -2.800 5 -3 2H-7C-8.500 2 -9.500 1.500 -9.500 0Z",
    heart:
      "M0 8.500C-6 4.500 -9.500 1 -9.500 -3C-9.500 -8.500 -2.500 -9.500 0 -4.500C2.500 -9.500 9.500 -8.500 9.500 -3C9.500 1 6 4.500 0 8.500Z",
    fish: "M-10 -5C-7.500 -4 -5.500 -2.500 -4 -1.500C-1 -5.500 6 -6 10 0C6 6 -1 5.500 -4 1.500C-5.500 2.500 -7.500 4 -10 5C-8.800 1.500 -8.800 -1.500 -10 -5Z",
  };
  const shapes = Object.fromEntries(
    Object.entries(OUTLINES).map(([name, d]) => [name, new Path2D(d)]),
  );

  window.Marks = { sign, shapes };
})();
