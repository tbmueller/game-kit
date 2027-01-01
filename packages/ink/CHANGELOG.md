# ink

## 1.3.0 (2026-12-31)

`Ink.stops(gradient, [[0, "#000000"], [1, "#ffffff"]])` puts the colors into a gradient and gives it back, and `Ink.dot(g, x, y, r, color)` is a filled circle. Nine games wrote out both, again and again.

## 1.2.0 (2026-12-31)
`Ink.mix(from, to, share)`: a color between two. Two games had the same one.
`Ink.seeded` and `Ink.mix` can be used in Node: `import "@coven/ink/ink.js"`, then `globalThis.Ink`. Scripts that make levels had copies of `seeded`.

## 1.1.1 (2026-12-31)

The code is laid out by Prettier now, one statement to a line. It does the same as before.

## 1.1.0 (2026-12-30)
`Ink.fit(canvas)` makes a canvas as large as the window, at the sharpness of the screen, and gives that sharpness back.

## 1.0.1 (2026-12-27)
Lives in `packages/` of the Nx workspace now. The drawing is the same.

## 1.0.0 (2026-12-27)
First version, taken out of three games.
