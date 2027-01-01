---
name: game-art
description: Draw or improve the art of a game built on game-kit (pieces, backgrounds, characters, effects) on canvas or as SVG, and judge it by looking. Use before drawing anything for a game, and when something is called ugly, derpy, flat or unclear.
---
# Art for a game
Find out first what the person it is for likes, and what they have turned down before.

The art is what people see first. **Never show a picture you haven't looked at yourself.**

## Tools
- `pen`: SVG with shading, for rich things that hold still. `ink`: canvas; draw a piece once with `Ink.sheet`, then stamp it. `wood`: grain. `squares`: outlines of shapes made of squares. `marks`: a sign for each color. `pixel`: Python, for the dollz style. Read the first lines of each file, they say how it is used.
- No picture files are needed so far: everything is drawn by code, and a whole game is 40 to 120 KB.

## The loop
1. Make `dev/scene.html` that draws the real page with a made-up level. Use the drawing functions of `page/art.js`, not copies.
2. Take a picture at double sharpness:
   `google-chrome --headless --disable-gpu --no-sandbox --allow-file-access-from-files --virtual-time-budget=4000 --force-device-scale-factor=2 --screenshot=out.png --window-size=390,844 --hide-scrollbars "file://$PWD/dev/scene.html"`
   Any Chrome or chrome-headless-shell will do.
3. Look, and say in words what is wrong ("the shavings look like macaroni"). Mend it, look again. Two or three rounds before anybody else sees it.
4. Look again blurred: `squint(4)` in a check, or shrink the picture. Neighbors of one color melt together; a moth's cream ruff became a double chin that way.
5. For a redrawing, put old and new on one sheet (`npx game-sheet out.png 640 old.png new.png`). For many variants, mix them and judge without knowing which is which.

## What works
- **Light:** a dark side below, a body color, a light upper edge, one small white glint, a soft shadow on the ground. Outline in a deep tone of the thing's own color, never plain black.
- **Something to find:** herbs in the soap, embroidery, books with bands. Seeded randomness (`Ink.seeded`), so that nothing flickers.
- **Quiet ground, rich pieces.** The background has low contrast and stays behind the text.
- **A sign with every color**, both on the piece and on the place where it belongs.
- **Movement ends in the shape the resting picture has** (size, tilt), or it pops.

## What tends to go wrong
Worried or vacant faces: keep the brow ends level, the eyes open, and mirror them exactly. Hair like a wig or a helmet. A mascot that looks like a famous one. Flat, generic mobile-game plastic. The same theme and the same hat on everything.
