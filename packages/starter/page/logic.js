// The rules, with no drawing, so they run in Node too. A small example to replace: touching a
// candle changes it and its neighbors, and all of them should burn. A board is a text such as
// "101": 1 burns, 0 is out.
{
  const touch = (board, i) =>
    [...board]
      .map((candle, k) => {
        if (Math.abs(k - i) > 1) return candle;
        return candle === "1" ? "0" : "1";
      })
      .join("");

  const won = (board) => !board.includes("0");

  // How many candles, and which to touch. Made backwards from the end, so each can be won.
  const LEVELS = [
    [3, [1]],
    [4, [0]],
    [4, [0, 2]],
    [5, [1, 3]],
    [6, [0, 3]],
    [7, [1, 2, 5]],
  ].map(([count, touches]) => touches.reduce(touch, "1".repeat(count)));

  // A good next move, or null. Touching one twice changes nothing, so it tries every set of
  // candles and takes the smallest.
  const next = (board) => {
    const candles = [...board].map((_, i) => i);
    let best = null;
    for (let set = 1; set < 1 << board.length; set++) {
      const touches = candles.filter((i) => (set >> i) & 1);
      const isShorter = !best || touches.length < best.length;
      if (isShorter && won(touches.reduce(touch, board))) best = touches;
    }
    return best ? best[0] : null;
  };

  globalThis.Logic = { touch, won, next, LEVELS };
}
