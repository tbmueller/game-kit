// From game-kit, packages/wood. Wood painted from noise, so no picture files.
//   Wood.stain(Wood.grain(420, 420, { seed: 5 }), ...Wood.WOODS.oak)     a canvas to use as a
//     texture. The grain runs sideways
//   grain: ring how close the lines are, wave how much they wander, knots [[x, y, size]].
//     stain: dark line, body, light. The fourth color in WOODS is for a side in the shade
// A 420 x 420 grain takes some 40 ms, so make each once and keep it.
(() => {
  // dark line, body, light, the side that faces us
  const WOODS = {
    maple: ["#c99a60", "#ecce9c", "#f9e8c6", "#a8743c"],
    cherry: ["#9c4f2c", "#cd8353", "#e6a878", "#7c3a1e"],
    birch: ["#d2b083", "#f3dfbd", "#fff5df", "#b48a58"],
    olive: ["#8a6a34", "#d3b06c", "#ecd59c", "#7d5c28"],
    oak: ["#a9702f", "#dfaa62", "#f3cd92", "#8c5a22"],
    padauk: ["#7c2c1c", "#b9553a", "#da8060", "#5e2014"],
    ash: ["#a89472", "#dccdb0", "#f2e8d2", "#8c7852"],
  };

  // A square of 256 x 256 random numbers, the same every time; noise() is smooth between them.
  const SIDE = 256;
  const table = new Float32Array(SIDE * SIDE);
  let seed = 7;
  for (let i = 0; i < table.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    table[i] = ((seed >> 8) & 0xffff) / 65535;
  }
  const at = (x, y) => table[(x & 255) + (y & 255) * SIDE];
  const ease = (t) => t * t * (3 - 2 * t);

  function noise(x, y) {
    const left = Math.floor(x);
    const top = Math.floor(y);
    const u = ease(x - left);
    const v = ease(y - top);
    const p = at(left, top);
    const q = at(left + 1, top);
    const r = at(left, top + 1);
    const s = at(left + 1, top + 1);
    return p + (q - p) * u + (r + (s - r) * u - p - (q - p) * u) * v;
  }

  // How the knots change a place: the lines bend around them, and their eyes are dark.
  function nearKnots(knots, x, y) {
    let bend = 0;
    let eye = 0;
    for (const [kx, ky, size] of knots) {
      const dx = (x - kx) / (size * 3.2);
      const dy = (y - ky) / size;
      const distance = dx * dx + dy * dy;
      const side = y < ky ? -1 : 1;
      bend += 2.6 * Math.exp(-distance * 0.9) * side * Math.min(1, Math.abs(dy) * 2);
      if (distance < 1.5) {
        const wide = (x - kx) ** 2 / (size * size * 0.5);
        const high = (y - ky) ** 2 / (size * size * 0.22);
        eye = Math.max(eye, Math.exp(-(wide + high)));
      }
    }
    return { bend, eye };
  }

  function grain(width, height, { ring = 0.05, wave = 5, seed = 0, knots = [] }) {
    // 0 dark to 1 light
    const values = new Float32Array(width * height);

    const lightness = (x, y) => {
      const { bend, eye } = nearKnots(knots, x, y);
      const drift =
        noise(x * 0.0035 + seed, y * 0.009 + seed * 3) * wave +
        noise(x * 0.011 + 9, y * 0.03 + seed) * wave * 0.22 +
        bend;
      const rings = y * ring + drift;
      const part = rings - Math.floor(rings);
      const line = part < 0.78 ? part / 0.78 : 1 - (part - 0.78) / 0.22;
      const deep = 0.45 + 0.55 * at(Math.floor(rings) + 40, (seed * 7) | 0);
      const hair = noise(x * 0.02 + seed, y * 0.85);
      const pore = noise(x * 0.07, y * 1.3 + 31) > 0.8 ? 0.13 : 0;
      const cloud = noise(x * 0.004, y * 0.012 + 50);
      return (
        0.86 -
        line ** 2.4 * 0.42 * deep -
        (hair - 0.5) * 0.3 -
        pore -
        (cloud - 0.5) * 0.28 -
        eye * 0.75
      );
    };

    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        values[y * width + x] = Math.max(0, Math.min(1, lightness(x, y)));
    return { width, height, values };
  }

  const channels = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

  // The colors for 0 to 255, as the four bytes of a pixel.
  function palette(dark, body, light) {
    const [darkest, middle, lightest] = [dark, body, light].map(channels);
    return Uint32Array.from({ length: 256 }, (_, i) => {
      const t = i / 255;
      const [from, to, share] =
        t < 0.6 ? [darkest, middle, t / 0.6] : [middle, lightest, (t - 0.6) / 0.4];
      const [r, g, b] = from.map((v, k) => Math.round(v + (to[k] - v) * share));
      return (255 << 24) | (b << 16) | (g << 8) | r;
    });
  }

  function stain({ width, height, values }, dark, body, light) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext("2d");
    const image = g.createImageData(width, height);
    const pixels = new Uint32Array(image.data.buffer);
    const colors = palette(dark, body, light);
    for (let i = 0; i < pixels.length; i++) pixels[i] = colors[(values[i] * 255) | 0];
    g.putImageData(image, 0, 0);
    return canvas;
  }

  window.Wood = { WOODS, grain, stain };
})();
