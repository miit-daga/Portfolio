import { TILE, WORLDS, metresOut, nextStarKm, onMap, outFrom, sayMetres, type LatLon, type Size } from "@/lib/neighbourhood";
import type { Screen, View } from "./street-map";

// The Sun over a town and the planets round it (street-map.ts is under them): their ways
// true to scale over the ground, each where it stands today; they themselves drawn far
// bigger than they'd be, or there'd be nothing to see.

const ROUND = 96;
const ICON: Record<string, number> = { Sun: 40, Mercury: 13, Venus: 18, Earth: 19, Mars: 15, Jupiter: 30, Saturn: 44, Uranus: 22, Neptune: 22 };
/** `at`: which of them is being told of, from the Sun (0) to the next star (9). `glow`: what GSAP lights its way with. */
export type Sky = { sun: LatLon; size: Size; angles: Record<string, number>; at: number; glow: number };
type G = CanvasRenderingContext2D;

export function loadIcons(onCome: () => void) {
    const all = new Map<string, HTMLImageElement>();
    for (const n of Object.keys(ICON)) {
        const im = new Image();
        im.onload = onCome;
        im.src = n === "Earth" ? "/lightspeed/earth.webp" : `/sky/${n.toLowerCase()}.webp`;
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
        ring(g, sky, metresOut(w, sky.size), v, s);
    });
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
        const spot = place(outFrom(sky.sun, metresOut(w, sky.size), sky.angles[w.name] ?? 0), v, s);
        const off = Math.hypot(spot[0] - here[0], spot[1] - here[1]);
        if (off < 24 && !on) continue;
        const size = ICON[w.name] * (on ? 1.35 : 1);
        icon(g, icons.get(w.name), spot, size);
        if (off > 34 || on) label(g, font, `${w.name}, ${sayMetres(metresOut(w, sky.size))}`, { at: spot, clear: size / 2 + 7, edge: s.w - 6 }, { bright: on, taken });
    }
    return taken;
}
