// How far down the page is, for what listens to scrolling. Each listener used to read
// window.scrollY for itself, after another had moved something, and every such reading
// has the browser work out the page's styles again, several times a frame. Here it's
// read once, before any of them is told.

let y = 0;
if (typeof window !== "undefined") {
    window.addEventListener("scroll", (e) => e.target === document && (y = window.scrollY), { passive: true, capture: true });
}

/** The page's scrollY, as it was when this scroll event began. Only for scroll listeners. */
export const pageY = () => y;
