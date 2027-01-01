// Whether the visitor arrives at the desk from outside (./arrival.tsx): on a
// computer, the first time each session, with nothing asked of the terminal in the
// address, and not under reduced motion. (Apart, so the server can put it in the page.)

export const SEEN = "desk-arrived";

/** The screens the desk is laid out for (also in public/terminal.html, which cannot import it). */
export const BIG = "(min-width: 1024px) and (min-height: 620px) and (pointer: fine)";

/** In the page before the desk: marks the page as arriving, for a computer's first visit this session. */
export const ARRIVING = `try{if(!location.search&&!sessionStorage.getItem("${SEEN}")&&matchMedia("${BIG} and (prefers-reduced-motion: no-preference)").matches)document.documentElement.setAttribute("data-desk-arriving","")}catch(e){}`;
