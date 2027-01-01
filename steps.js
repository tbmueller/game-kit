// From game-kit, packages/testing. Short words for steps, in any game: "inject": ["steps.js"] in
// dev/checks.json.
//   wait(ms)      until(() => ...)     waits for a thing, 3 seconds at most: better than for a time
//   press(id)     text(id)             saved("my-game") reads the browser's copy
//   drag(element, [[x, y], ...])       with pointer events made up in the page. A third argument
//                                      false doesn't let go; a fourth is "touch" or "mouse"
//   key(element, "ArrowLeft", 3)       mid("#undo") is where to put a finger:  @finger return
//                                      [mid("#undo")]
// For the layout, each gives the ones that are wrong, so an empty list is good: outside("button")
// not wholly in the window, small("button") under 44 px, crowded("button") lying over each other.
// Hidden ones don't count. boxes("button") are all that show. fits("say") is whether the text of an
// element fits into it, fits() asks that of the line "say".
//   await painted(500)   how often something was drawn on a canvas in so many milliseconds: 0 when
//                        the page rests
// For a game with the usual ids and a window.Game: S(5) opens level 5 from the list and waits;
// still() waits until Game.still, which the game answers; over() is whether the next level is
// offered; say() is what the page says; look() is a number for the picture on the canvas "table" as
// it is now; same(a, b) compares positions.
// A game that needs one of these to be different says so in its dev/help.js, which comes later.
// squint() blurs the page for a picture: what melts together there is hard to tell apart. squint(0)
// ends it. It knows no game: words for your own levels go in the game's dev/help.js.
{
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const find = (id) => document.getElementById(id);

  const until = async (is) => {
    for (let i = 0; i < 120 && !is(); i++) await wait(25);
  };

  const drag = async (element, points, letGo = true, pointerType = "") => {
    const send = (type, [clientX, clientY]) =>
      element.dispatchEvent(
        new PointerEvent(type, {
          clientX,
          clientY,
          pointerId: 1,
          pointerType,
          isPrimary: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    send("pointerdown", points[0]);
    for (const point of points.slice(1)) send("pointermove", point);
    if (letGo) send("pointerup", points.at(-1));
    await wait(20);
  };

  const key = (element, name, times = 1) => {
    for (let i = 0; i < times; i++)
      element.dispatchEvent(
        new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }),
      );
  };

  const mid = (what) => {
    const element = typeof what === "string" ? document.querySelector(what) : what;
    const box = element.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  };

  const boxes = (what) =>
    [...document.querySelectorAll(what)]
      .map((el) => ({
        el,
        name: el.id || el.textContent.trim().slice(0, 20) || el.tagName,
        r: el.getBoundingClientRect(),
      }))
      .filter(({ r }) => r.width && r.height);

  const ALMOST = 0.5; // pixels: a browser rounds

  const outside = (what) =>
    boxes(what)
      .filter(
        ({ r }) =>
          r.left < -ALMOST ||
          r.top < -ALMOST ||
          r.right > innerWidth + ALMOST ||
          r.bottom > innerHeight + ALMOST,
      )
      .map(({ name }) => name);

  const small = (what, least = 44) =>
    boxes(what)
      .filter(({ r }) => Math.min(r.width, r.height) < least - ALMOST)
      .map(({ name }) => name);

  const overlap = (a, b) =>
    !a.el.contains(b.el) &&
    !b.el.contains(a.el) &&
    Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > ALMOST &&
    Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > ALMOST;

  const crowded = (what) => {
    const all = boxes(what);
    return all.flatMap((a, i) =>
      all
        .slice(i + 1)
        .filter((b) => overlap(a, b))
        .map((b) => `${a.name} and ${b.name}`),
    );
  };

  // a browser rounds: the text may be a pixel larger than its box
  const fits = (id = "say") => {
    const element = find(id);
    return (
      element.scrollHeight <= element.clientHeight + 1 &&
      element.scrollWidth <= element.clientWidth + 1
    );
  };

  const painted = async (ms) => {
    const canvas = CanvasRenderingContext2D.prototype;
    const words = ["drawImage", "fill", "fillRect", "stroke"];
    const own = words.map((word) => canvas[word]);
    let count = 0;
    words.forEach((word, i) => {
      canvas[word] = function (...given) {
        count += 1;
        return own[i].apply(this, given);
      };
    });
    await wait(ms);
    words.forEach((word, i) => {
      canvas[word] = own[i];
    });
    return count;
  };

  const look = (id = "table") => {
    const canvas = find(id);
    const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    let sum = 0;
    for (let i = 0; i < data.length; i += 52)
      sum = (sum * 31 + data[i] + data[i + 1] * 3 + data[i + 2] * 5 + data[i + 3] * 7) | 0;
    return sum;
  };

  Object.assign(window, {
    wait,
    until,
    drag,
    key,
    mid,
    boxes,
    outside,
    small,
    crowded,
    fits,
    painted,
    look,
    press: (id) => find(id).click(),
    text: (id) => find(id).textContent,
    saved: (name) => JSON.parse(localStorage.getItem(name)),
    same: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    still: async () => {
      for (let i = 0; i < 400 && window.Game?.still === false; i++) await wait(25);
    },
    S: async (level) => {
      find("levels").click();
      document.querySelectorAll("#grid button")[level - 1].click();
      await window.still(); // the game may have its own
    },
    over: () => !find("next").hidden,
    say: () => find("say").textContent,
    squint: (px = 5) => {
      document.documentElement.style.filter = px ? `blur(${px}px)` : "";
    },
  });
}
