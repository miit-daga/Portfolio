import { PROBE, TILE, WORLDS, metresOut, yearOf, type World, nextStarKm, onMap, outFrom, sayMetres, type LatLon, type Size, type View } from "@/lib/neighbourhood";
import type { Screen } from "./tiles";

// The Sun over a town and the planets round it (street-map.ts is under them): their ways
// true to scale over the ground, each where it stands today; they themselves drawn far
// bigger than they'd be, or there'd be nothing to see.

const ROUND = 96;
const ICON: Record<string, number> = { Sun: 40, Mercury: 13, Venus: 18, Earth: 19, Mars: 15, Jupiter: 30, Saturn: 44, Uranus: 22, Neptune: 22, [PROBE]: 9 };
/** `at`: which of them is being told of, from the Sun (0) to the next star (9). `glow`: what GSAP lights its way with. */
export type Sky = { sun: LatLon; size: Size; angles: Record<string, number>; at: number; glow: number; /** light on its way out: how much of the way to the one told of, 0 when there's none */ light: number; /** how long before or after today it's shown, in days, and how many go by in a second */ days: number; pace: number };
type G = CanvasRenderingContext2D;

export const pictureOf = (name: string) => (name === "Earth" ? "/lightspeed/earth.webp" : `/sky/${name.toLowerCase()}.webp`);

export function loadIcons(onCome: () => void) {
    const all = new Map<string, HTMLImageElement>();
    for (const n of Object.keys(ICON).filter((name) => name !== PROBE)) {
        const im = new Image();
        im.onload = onCome;
        im.src = pictureOf(n);
        all.set(n, im);
    }
    return all;
}

const place = (p: LatLon, v: View, s: Screen): [number, number] => {
    const m = onMap(p);
    const k = TILE * 2 ** v.z;
    return [s.cx + (m.x - v.x) * k, s.cy + (m.y - v.y) * k];
};

function ring(g: G, sky: Sky, metres: number, v: View, s: Screen) {
    g.beginPath();
    let was = 0;
    for (let i = 0; i <= ROUND; i++) {
        const [x, y] = place(outFrom(sky.sun, metres, (i / ROUND) * 360), v, s);
        // (round the back of the world, it goes off one side of the map and on at the other)
        const jump = i > 0 && Math.abs(x - was) > TILE * 2 ** v.z * 0.5;
        g[i && !jump ? "lineTo" : "moveTo"](x, y);
        was = x;
    }
    g.stroke();
}

function icon(g: G, im: HTMLImageElement | undefined, [x, y]: [number, number], size: number) {
    if (!im?.naturalWidth) return;
    const h = (size * im.naturalHeight) / im.naturalWidth;
    g.drawImage(im, x - size / 2, y - h / 2, size, h);
}

/** A name beside something: to its right, or its left where there's no room. */
function label(g: G, font: string, text: string, { at, clear, edge }: { at: [number, number]; clear: number; edge: number }, { bright, taken }: { bright: boolean; taken: DOMRect[] }) {
    g.font = `${bright ? 600 : 500} ${bright ? 14 : 13}px ${font}`;
    g.textAlign = "left";
    g.textBaseline = "middle";
    const wide = g.measureText(text).width;
    const y = at[1];
    const x = at[0] + clear + wide > edge ? at[0] - clear - wide : at[0] + clear;
    const box = new DOMRect(x - 2, y - 10, wide + 4, 20);
    if (!bright && taken.some((t) => t.left < box.right && t.right > box.left && t.top < box.bottom && t.bottom > box.top)) return;
    taken.push(box);
    g.lineWidth = 4;
    g.strokeStyle = "#0a0d12";
    g.strokeText(text, x, y);
    g.fillStyle = bright ? "#fde68a" : "#e5e7eb";
    g.fillText(text, x, y);
}

/** Which way one is from the Sun at the day that's shown; only Voyager goes round nothing. */
const wayNow = (sky: Sky, w: World) => (sky.angles[w.name] ?? 0) + (w.name === PROBE ? 0 : (360 * sky.days) / yearOf(w));

const TRAIL = 26; // pieces of it
/** The way it has just come, brightest at its heels: longer the faster it goes. */
function trail(g: G, sky: Sky, w: World, bright: number, { v, s }: { v: View; s: Screen }) {
    const long = Math.max(-340, Math.min(340, ((360 * sky.pace) / yearOf(w)) * 0.8));
    if (Math.abs(long) < 1.5 || w.name === PROBE) return;
    const [metres, now] = [metresOut(w, sky.size), wayNow(sky, w)];
    g.lineCap = "round";
    let was = place(outFrom(sky.sun, metres, now), v, s);
    for (let i = 1; i <= TRAIL; i++) {
        const next = place(outFrom(sky.sun, metres, now - (long * i) / TRAIL), v, s);
        const left = 1 - i / TRAIL;
        g.lineWidth = 1 + 5.5 * left;
        g.strokeStyle = `rgba(255,${Math.round(200 + 45 * left)},${Math.round(110 + 110 * left)},${bright * left ** 1.5})`;
        g.beginPath();
        g.moveTo(...was);
        g.lineTo(...next);
        g.stroke();
        was = next;
    }
    g.lineCap = "butt";
}

/** How far out the one told of is, in metres. */
export const toldOf = (sky: Pick<Sky, "size" | "at">) => (sky.at > WORLDS.length ? nextStarKm(sky.size) * 1000 : metresOut(WORLDS[Math.max(1, sky.at) - 1], sky.size));

/** Light that left the Sun a while ago: a shell of it, still going. */
function drawLight(g: G, sky: Sky, v: View, s: Screen) {
    const metres = toldOf(sky) * sky.light;
    const fade = Math.min(1, (1 - sky.light) * 12);
    for (const [wide, strength] of [[16, 0.1], [7, 0.22], [2, 1]]) {
        g.lineWidth = wide;
        g.strokeStyle = `rgba(255,246,214,${strength * fade})`;
        ring(g, sky, metres, v, s);
    }
}
/** Voyager 1 goes round nothing: the way it has come, straight out. */
function drawProbe(g: G, sky: Sky, on: boolean, { v, s }: { v: View; s: Screen }) {
    const [a, b] = [place(sky.sun, v, s), place(outFrom(sky.sun, metresOut(WORLDS[WORLDS.length - 1], sky.size), sky.angles[PROBE] ?? 0), v, s)];
    g.setLineDash([2, 6]);
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = on ? "#fde68a" : "#e5e7eb";
    g.beginPath();
    g.arc(...b, on ? 5 : 3, 0, 7);
    g.fill();
}

/** Draws them; what they take up, for the map's own names to keep clear of. */
export function drawSky(g: G, font: string, sky: Sky, icons: Map<string, HTMLImageElement>, { v, s }: { v: View; s: Screen }): DOMRect[] {
    const taken: DOMRect[] = [];
    const here = place(sky.sun, v, s);
    const halo = g.createRadialGradient(...here, 0, ...here, 74);
    halo.addColorStop(0, "rgba(255,190,90,0.6)");
    halo.addColorStop(1, "rgba(255,150,50,0)");
    WORLDS.forEach((w, i) => {
        const on = i + 1 === sky.at;
        g.strokeStyle = on ? `rgba(253,230,138,${0.35 + 0.6 * sky.glow})` : "rgba(203,213,225,0.34)";
        g.lineWidth = on ? 1.4 + sky.glow : 1;
        if (w.name === PROBE) drawProbe(g, sky, on, { v, s });
        else ring(g, sky, metresOut(w, sky.size), v, s);
    });
    if (sky.light > 0 && toldOf(sky) < 1.95e7) drawLight(g, sky, v, s);
    if (sky.at > WORLDS.length) {
        g.strokeStyle = `rgba(253,230,138,${0.3 + 0.6 * sky.glow})`;
        g.lineWidth = 2;
        if (nextStarKm(sky.size) < 19_500) ring(g, sky, nextStarKm(sky.size) * 1000, v, s);
    }
    g.fillStyle = halo;
    g.fillRect(here[0] - 74, here[1] - 74, 148, 148);
    icon(g, icons.get("Sun"), here, ICON.Sun);
    taken.push(new DOMRect(here[0] - 22, here[1] - 22, 44, 44));
    // (the one being told of first, so its name has the room; one lost in the Sun's glare isn't drawn)
    const order = WORLDS.map((w, i) => ({ w, on: i + 1 === sky.at })).sort((a, b) => Number(b.on) - Number(a.on) || b.w.au - a.w.au);
    for (const { w, on } of order) {
        const spot = place(outFrom(sky.sun, metresOut(w, sky.size), wayNow(sky, w)), v, s);
        const off = Math.hypot(spot[0] - here[0], spot[1] - here[1]);
        if (off < 24 && !on) continue;
        const size = ICON[w.name] * (on ? 1.35 : 1);
        trail(g, sky, w, on ? 0.95 : 0.6, { v, s });
        icon(g, icons.get(w.name), spot, size);
        if (off > 34 || on) label(g, font, `${w.name}, ${sayMetres(metresOut(w, sky.size))}`, { at: spot, clear: size / 2 + 7, edge: s.w - 6 }, { bright: on, taken });
    }
    return taken;
}
