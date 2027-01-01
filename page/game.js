// Playing, saving, and putting the picture together. The rules are in logic.js, the drawings in
// art.js. The kit pieces below don't know each other: take one out and the rest still work.
{
  const { LEVELS, touch, won, next } = window.Logic;
  const KEY = "my-game"; // never change it once people have played
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const find = (id) => document.getElementById(id);
  const canvas = find("table");
  const g = canvas.getContext("2d");
  const say = window.Say(find("say"));
  const finished = window.Done({ count: LEVELS.length });

  let level = 1;
  let board = "";
  let hinted = null; // the candle a hint points at

  // half: a level that was left in the middle
  function begin(number, half) {
    level = number;
    board = half?.b || LEVELS[level - 1];
    turns.load(half?.past);
    say(level === 1 ? "Light every candle. Each one changes its neighbors too." : "");
    find("taps").replaceChildren(...[...board].map((_, i) => makeButton(i)));
    refresh();
  }

  function makeButton(i) {
    const button = document.createElement("button");
    button.type = "button";
    button.onclick = () => tap(i);
    return button;
  }

  function tap(i) {
    if (won(board)) return;
    turns.mark();
    board = touch(board, i);
    say("");
    if (won(board)) finish();
    else keep();
    refresh();
  }

  function finish() {
    say("All of them are burning.");
    finished.add(level);
    save.change({ n: finished.later(level), done: finished.list, half: null });
  }

  const keep = () => kept.put({ n: level, b: board, past: turns.past.slice(-30) });

  // Everything on the page that follows from the position.
  function refresh() {
    const over = won(board);
    find("which").textContent = `Level ${level}`;
    find("tools").hidden = over;
    find("next").hidden = !over;
    find("next").textContent = finished.all ? "Pick a level" : "Next level";
    turns.refresh();
    [...find("taps").children].forEach((button, i) => {
      const state = board[i] === "1" ? "burning" : "out";
      button.setAttribute("aria-label", `Candle ${i + 1}, ${state}`);
    });
    loop.wake();
  }

  // Only shows what the rules decided.
  function draw() {
    const sharp = window.Ink.fit(canvas);
    const time = performance.now() / 1000;
    g.setTransform(sharp, 0, 0, sharp, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    [...find("taps").children].forEach((button, i) => {
      const box = button.getBoundingClientRect();
      const size = Math.min(box.width / 44, box.height / 124);
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2 + 58 * size;
      if (hinted === i) {
        g.fillStyle = "rgb(246 234 210 / .22)";
        window.Ink.box(g, box.left, y - 122 * size, box.width, 130 * size, 12);
        g.fill();
      }
      const burning = board[i] === "1";
      window.Art.candle(g, { x, y, size: size * 0.9, burning, time, calm });
    });
  }

  const loop = window.Loop({ draw, idle: calm ? null : { every: 2, lasts: 1 } });

  const isBoard = (value, length) => value.length === length && /^[01]+$/.test(value);
  const kept = window.Kept({
    box: { get: () => save.state.half, set: (half) => save.change({ half }) },
    fair: ({ n, b, past }) =>
      n === save.state.n && [b, ...past].every((value) => isBoard(value, LEVELS[n - 1].length)),
  });

  const turns = window.Turns({
    get: () => board,
    set: (position) => {
      board = position;
    },
    changed: () => {
      say("");
      refresh();
      keep();
    },
    hint: {
      next,
      show(i) {
        hinted = i;
        if (i !== null) say("Try the glowing one.");
        loop.wake();
      },
    },
  });

  const save = window.Save({
    key: KEY,
    first: { n: 1, done: [], half: null },
    sane: ({ n, done }) =>
      Number.isInteger(n) && n >= 1 && n <= LEVELS.length && finished.fair(done),
    further: (a, b) => finished.further(a.done, b.done),
    adopt({ n, done }) {
      const isNews = finished.join(done);
      begin(n, kept.get());
      if (isNews) save.change({ done: finished.list });
    },
    note: (text) => {
      find("where").textContent = text;
    },
  });

  const go = (number) => {
    begin(number);
    save.change({ n: level, half: null });
  };

  const book = window.Book({
    dialog: find("book"),
    grid: find("grid"),
    button: find("levels"),
    close: find("close"),
    count: LEVELS.length,
    now: () => level,
    tile: (number, button) => {
      const isDone = finished.has(number);
      button.textContent = number;
      button.classList.toggle("done", isDone);
      button.setAttribute("aria-label", `Level ${number}${isDone ? ", done" : ""}`);
    },
    pick: go,
  });

  find("next").onclick = () => {
    if (finished.all) book.open();
    else go(finished.later(level));
  };
  turns.bind(
    { undo: find("undo"), again: find("again"), hint: find("hint") },
    () => LEVELS[level - 1],
  );
  finished.join(save.state.done);
  begin(save.state.n, kept.get());
  save.start();
  addEventListener("resize", () => loop.wake());

  // for dev/
  window.Game = {
    get board() {
      return board;
    },
    get level() {
      return level;
    },
    get hinted() {
      return hinted;
    },
  };
}
