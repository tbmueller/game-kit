// From game-kit, packages/pen. Shaded, outlined shapes as SVG text, for rich things that hold
// still. Works in Node too.
//   Pen.S("M0 0h40v30h-40z", "#b83a4e")     a solid shape: S(path, color, { w outline, s shade, rim
//                                           light, in: what is painted inside })
//   T bent tube, L line, F flat fill, G group with a transform, clip, grad, glow, shine; box, ell
//     and thru (a smooth line through points) make paths
// Each solid shape is:
// a fill, a cool shade creeping in from the lower right, a warm rim of light on the upper left, and
// an outline in a dark tone of the same color.
(() => {
  const channels = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

  const mix = (from, to, share) => {
    const end = channels(to);
    const mixed = channels(from).map((v, i) => Math.round(v + (end[i] - v) * share));
    return "#" + mixed.map((v) => v.toString(16).padStart(2, "0")).join("");
  };

  const brightness = (color) => {
    const [r, g, b] = channels(color);
    return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
  };

  const line = (color) => mix(color, "#26081f", 0.56 + 0.22 * brightness(color));
  const dark = (color, share = 0.32) => mix(color, "#431a4c", share);
  const lite = (color, share = 0.5) => mix(color, "#fff3cf", share);
  const f = (number) => Math.round(number * 100) / 100;

  let ids = 0;
  const newId = () => {
    ids += 1;
    return "p" + ids;
  };

  const ell = (x, y, rx, ry = rx) =>
    `M${f(x - rx)} ${f(y)}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;

  const box = (x, y, w, h, radius = 0) => {
    const r = Math.min(radius, w / 2, h / 2);
    const across = w - 2 * r;
    const down = h - 2 * r;
    return (
      `M${x + r} ${y}h${across}q${r} 0 ${r} ${r}v${down}q0 ${r} ${-r} ${r}` +
      `h${-across}q${-r} 0 ${-r} ${-r}v${-down}q0 ${-r} ${r} ${-r}z`
    );
  };

  // A smooth line through points: the hand's way of drawing petals, drips and outlines. closed
  // joins the ends.
  const thru = (points, closed = false, tension = 0.5) => {
    const count = points.length;
    const at = (i) =>
      closed ? points[(i + count) % count] : points[Math.max(0, Math.min(count - 1, i))];
    // one third of the way to b, bent by where the line comes from or goes to
    const control = (b, from, to, sign) =>
      `${f(b[0] + (sign * ((to[0] - from[0]) * tension)) / 3)} ${f(b[1] + (sign * ((to[1] - from[1]) * tension)) / 3)}`;

    let d = `M${f(points[0][0])} ${f(points[0][1])}`;
    for (let i = 0; i < (closed ? count : count - 1); i++) {
      const [before, start, end, after] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      d += `C${control(start, before, end, 1)} ${control(end, start, after, -1)} ${f(end[0])} ${f(end[1])}`;
    }
    return d + (closed ? "z" : "");
  };

  const F = (d, color, alpha = 1) => `<path d="${d}" fill="${color}" fill-opacity="${alpha}"/>`;

  const L = (d, color, width = 2.4, alpha = 1, more = "") =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-opacity="${alpha}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

  const G = (inside, transform) => `<g transform="${transform}">${inside}</g>`;

  // The outline again as a wide stroke, pushed inwards from the lower right (-1) or the upper left (1).
  const band = (d, width, color, alpha, side) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(width)}" stroke-opacity="${alpha}" stroke-linejoin="round" transform="translate(${f(side * width * 0.42)} ${f(side * width * 0.34)})"/>`;

  const softShade = (d, size, color) => {
    const id = newId();
    const blur = f(Math.min(3.4, size * 0.16));
    const bands = band(d, size * 1.9, color, 0.4, -1) + band(d, size * 0.95, color, 0.62, -1);
    return `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${blur}"/></filter><g filter="url(#${id})">${bands}</g>`;
  };

  const S = (d, color, options = {}) => {
    const {
      w: outline = 3.4,
      s: shading = 16,
      rim = 5,
      shade = dark(color),
      light = lite(color),
      fill = color,
      line: outlineColor = line(color),
      rule,
      in: inside = "",
    } = options;
    const id = newId();
    const holes = rule ? ` clip-rule="${rule}" fill-rule="${rule}"` : "";
    const painted =
      (shading ? softShade(d, shading, shade) : "") +
      inside +
      (rim ? band(d, rim, light, 0.85, 1) : "");
    const edge = outline
      ? `<path d="${d}" fill="none" stroke="${outlineColor}" stroke-width="${outline}" stroke-linejoin="round" stroke-linecap="round"/>`
      : "";
    return `<g><clipPath id="${id}"><path d="${d}"${holes}/></clipPath><path d="${d}" fill="${fill}"${holes}/><g clip-path="url(#${id})">${painted}</g>${edge}</g>`;
  };

  // A bent tube: handles, arms, hoops.
  const T = (d, color, width = 7) => {
    const moved = (share) => `transform="translate(${f(-width * share)} ${f(-width * share)})"`;
    return (
      L(d, line(color), width + 6.8) +
      L(d, dark(color, 0.26), width) +
      L(d, color, width * 0.62, 1, moved(0.15)) +
      L(d, lite(color, 0.5), width * 0.2, 0.8, moved(0.28))
    );
  };

  // The name to fill with, and the text that has to be in the picture for it.
  const grad = (stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => {
    const id = newId();
    const inside = stops
      .map(
        ([offset, color, alpha = 1]) =>
          `<stop offset="${offset}" stop-color="${color}" stop-opacity="${alpha}"/>`,
      )
      .join("");
    return [
      `url(#${id})`,
      `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${inside}</linearGradient>`,
    ];
  };

  const glow = (x, y, rx, color, alpha = 0.8, ry = rx) => {
    const id = newId();
    return `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${alpha}"/><stop offset=".45" stop-color="${color}" stop-opacity="${alpha * 0.4}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`;
  };

  const clip = (d, inside) => {
    const id = newId();
    return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inside}</g>`;
  };

  const shine = (d, width = 6, alpha = 0.75) => L(d, "#ffffff", width, alpha);

  const seeded = (seed) => () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const Pen = {
    mix,
    line,
    dark,
    lite,
    f,
    seeded,
    ell,
    box,
    thru,
    S,
    L,
    T,
    F,
    G,
    grad,
    glow,
    clip,
    shine,
  };

  if (typeof module !== "undefined") module.exports = Pen;
  else window.Pen = Pen;
})();
