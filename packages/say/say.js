// From game-kit, packages/say. The line of text that tells the player something. Two kinds of
// message:
//   const say = Say(document.getElementById("say"));          an element with role="status", so it
//     is read out too
//   say("Room for 5 more.")                    a standing message: it stays until the next one.
//                                              say("") for none
//   say("The garden is done.", "won")          with a class name for the element, gone again with the message
//   say.brief("It doesn't fit there.")         why a tap did nothing: shown for a moment, then the
//                                              standing message is back
// Say with brief() what is only true of one tap. Anything else the player does should call say(),
// which ends a brief message at once.
// Say(el, { lasts: 3000 }): how many milliseconds a brief message stays at least. A long one stays
// longer, to be read
window.Say = (element, { lasts = 3000 } = {}) => {
  let standing = { text: "", kind: "" };
  let worn = ""; // the class name the element has from us now
  let timer = 0;

  const show = ({ text, kind }) => {
    if (element.textContent !== text) element.textContent = text; // twice would be read out twice
    if (worn === kind) return;
    if (worn) element.classList.remove(worn);
    if (kind) element.classList.add(kind);
    worn = kind;
  };

  const showStanding = () => {
    clearTimeout(timer);
    show(standing);
  };

  const say = (text, kind = "") => {
    standing = { text, kind };
    showStanding();
  };

  say.brief = (text) => {
    clearTimeout(timer);
    show({ text, kind: "" });
    timer = setTimeout(showStanding, Math.max(lasts, text.length * 70));
  };
  return say;
};
