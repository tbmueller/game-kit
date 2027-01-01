// From game-kit, packages/loop. Draws only while something moves, so a page that is just open costs
// no battery.
//   const loop = Loop({
//     draw: () => { ... },                     draws one whole picture. Settle what has arrived
//                                              first, then draw, or one frame shows it missing
//     busy: () => flights.length > 0,          is anything moving? While it is, draw() runs every frame
//     idle: { every: 1.5, lasts: .5 },         optional: when all is still, move for a moment now
//                                              and then (a blink). Leave it out for people who
//                                              asked for less motion
//   });
//   loop.wake()       something changed: draw at least once
//   loop.wake(2)      and keep drawing for 2 seconds
window.Loop = ({ draw, busy = () => false, idle = null }) => {
  const now = () => performance.now() / 1000;
  let frame = 0;
  let nap = 0;
  let awakeUntil = 0;

  const wake = (seconds = 0) => {
    awakeUntil = Math.max(awakeUntil, now() + seconds);
    clearTimeout(nap);
    if (!frame) frame = requestAnimationFrame(tick);
  };

  function tick() {
    frame = 0;
    draw();
    if (document.hidden || frame) return; // draw() may have asked for the next one itself
    if (busy() || now() < awakeUntil) {
      frame = requestAnimationFrame(tick);
    } else if (idle) {
      clearTimeout(nap);
      nap = setTimeout(() => wake(idle.lasts), idle.every * 1000);
    }
  }

  // a page that was hidden in the middle of something goes on
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) wake();
  });
  return { wake };
};
