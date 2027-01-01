// Every level can be won, and hints alone win from any muddle: node dev/rules.mjs
import "../page/logic.js";

const { LEVELS, touch, won, next } = globalThis.Logic;
const GAMES = 200; // for each level
const MOST_HINTS = 20;

function muddle(board, touches) {
  let muddled = board;
  for (let i = 0; i < touches; i++)
    muddled = touch(muddled, Math.floor(Math.random() * muddled.length));
  return muddled;
}

function followHints(start) {
  let board = start;
  for (let i = 0; i < MOST_HINTS && !won(board); i++) {
    const move = next(board);
    if (move === null) return false;
    board = touch(board, move);
  }
  return won(board);
}

const stuck = [];
LEVELS.forEach((start, i) => {
  for (let game = 0; game < GAMES; game++)
    if (!followHints(muddle(start, game % 20))) stuck.push(i + 1);
});

if (stuck.length) console.log("levels that got stuck:", [...new Set(stuck)].join(", "));
console.log(
  `${LEVELS.length} levels, ${LEVELS.length * GAMES} games finished by hints, ${stuck.length} wrong`,
);
process.exit(stuck.length ? 1 : 0);
