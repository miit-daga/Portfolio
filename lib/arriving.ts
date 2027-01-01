// Does a page make an entrance (components/ui/arrival.tsx)? On a computer, the first
// time each session, with nothing asked for in the address, and not under reduced
// motion. Settled by this script in the page itself, before the first paint, so what
// arrives doesn't show and then vanish; globals.css hides it meanwhile (and shows it
// anyway after a few seconds, should the page's code never come).

/** A computer with a mouse, big enough for the scroll films, with motion allowed. */
export const FITS = "(min-width: 1024px) and (min-height: 560px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
export type Arriving = "resume" | "arcade" | "isro";
/** The still Earth the ISRO page opens on (India toward us), asked for at once. */
export const EARTH = "/arcade/isro/world-earth.webp";
export const seenKey = (page: Arriving) => `arrived-${page}`;
export const arrivingScript = (page: Arriving) =>
    `try{if(!location.search&&!sessionStorage.getItem("${seenKey(page)}")&&matchMedia("${FITS}").matches)document.documentElement.setAttribute("data-arriving","${page}")${page === "isro" ? `,new Image().src="${EARTH}"` : ""}}catch(e){}`;

/** The pieces of a page that arrive under one name. */
export const parts = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-arrive="${name}"]`)];

/** Holds the animations till the picture is ready to be shown, `ms` at most. */
export function playWhenIn(all: Animation[], picture: HTMLImageElement | undefined, ms: number) {
    all.forEach((a) => a.pause());
    const go = () => all.forEach((a) => a.playState === "paused" && a.play());
    void Promise.race([picture?.decode().catch(() => {}), new Promise((done) => window.setTimeout(done, ms))]).then(go);
}
