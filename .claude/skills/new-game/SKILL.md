---
name: new-game
description: Make a new browser game on game-kit from an idea or a screenshot of a mobile ad, from the rules to a page to play. Use when a new game is asked for, or when one that has only its art or its starter needs to become playable.
---
# A new game

1. **Find out how it is played.** An ad shows one screen and often a false one. Name the kind of game, search for its rules, and read at least one page that explains them. Say which rules you couldn't confirm. Leave out timers, lives, ads and shops.
2. **Choose a look of its own.** Ask what whoever it is for likes. Look at what the last two games were and take another one. Never copy the ad's art or name. The theme should explain the rule: soap bars go through graters, wires hold a box shut.
3. **Start it:** in game-kit, `npm run new -- its-name "What you do in it"`. It becomes a repo of its own next to game-kit, with header, undo, hint, start over, level list and saving. Don't write those again, and don't put a game inside game-kit.
4. **Art before anything else.** Draw one full screen in `page/art.js`, shown by `dev/scene.html`, with real pieces, the buttons, and the moment that matters most (a bar halfway through its grater). See the skill `game-art`. **Show the picture and the name to whoever the game is for, and wait for a yes.** Research and rules can go on meanwhile.
5. **Rules** in `page/logic.js`: no drawing, no clock, runs in Node. A position is plain JSON or a short text. It needs `start`, a way to make a move, `won`, and a way to find a good next move for hints.
6. **Levels:** see `make-levels`.
7. **Put it together** in `page/game.js`:
   - The rules decide at once, the animation only shows what they decided. Then quick taps and slow phones can't change a game.
   - In `draw()` first settle what has arrived, then draw. Otherwise a thing is missing for one frame.
   - A drag over 8 px is not a tap. What a held piece would do appears after about 0.2 s and fades in; at once, every quick tap flashes the picture.
   - Level 1 says in one sentence what to do. Later sentences come with the level that needs them.
   - No jump in the layout when the buttons change at the end of a level: give the text line a fixed height.
   - Under `prefers-reduced-motion` nothing flies, turns or pulses.
   - Everything can be done by keyboard, and `role="status"` says what happened.
8. **Saving:** see `save-progress`. Choose the save key now, it can never change.
9. **Checks:** see `game-checks`, also for the limits in `dev/speed.json`. Then **online:** see `go-live`.
10. Replace the starter's sentences in `README.md` and `AGENTS.md` with this game's: what it is, a small picture (webp, under 100 KB), how to run it, how it is built, how it is tested. Write both for a stranger. Addresses of private copies and personal notes stay out.

If undo makes no sense because no move can ever hurt, leave it out and say why in the README. If two games now need the same thing, see `share-code`.
