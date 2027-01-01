// This game's own words for steps, on top of the kit's steps.js.
Object.assign(window, {
  tap: (i) => document.querySelectorAll("#taps button")[i].click(),
});
