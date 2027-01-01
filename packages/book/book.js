// From game-kit, packages/book. The list of levels, in a <dialog>. It opens at the level being
// played, for the eye and for the keyboard.
//   const book = Book({
//     dialog, grid, button, close,             the elements: the <dialog>, the box for the levels
//                                              in it, what opens it and what closes it
//     count: 58,                               how many levels
//     now: () => n,                            the level being played, from 1
//     tile: (k, b) => { b.textContent = k; },  fill the button of level k: its picture, its
//       aria-label, a class if it is done
//     pick: (k) => { ... },                    the player chose level k
//     opening: () => { ... },                  optional: just before it opens, for a heading that counts
//   });
//   book.open()
window.Book = ({ dialog, grid, button, close, count, now, tile, pick, opening = () => {} }) => {
  const levelButton = (level) => {
    const element = document.createElement("button");
    element.type = "button";
    tile(level, element);
    if (level === now()) element.setAttribute("aria-current", "true");
    element.onclick = () => {
      dialog.close();
      pick(level);
    };
    return element;
  };

  // in the middle of the box, as far as that goes
  const showCurrent = () => {
    const current = grid.querySelector("[aria-current]");
    if (!current) return;
    current.focus();
    const top = current.getBoundingClientRect().top - grid.getBoundingClientRect().top;
    grid.scrollTop += top - (grid.clientHeight - current.offsetHeight) / 2;
  };

  const open = () => {
    opening();
    grid.replaceChildren(...Array.from({ length: count }, (_, i) => levelButton(i + 1)));
    dialog.showModal();
    showCurrent();
  };

  button.onclick = open;
  close.onclick = () => dialog.close();
  return { open };
};
