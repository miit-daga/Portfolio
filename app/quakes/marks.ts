import { eyeOver, onDisc } from "@/lib/globe-view";
import type { Quake } from "@/lib/quakes";
import { globeIn } from "./globe";

// The earthquakes on the globe, each a dot as big as it was, lit as it happens.

const POP_MS = 1400;
/** From yellow for the small to red for the great. */
const inkOf = (mag: number) => `hsl(${Math.max(0, 52 - mag * 8)} 96% ${Math.max(54, 70 - mag * 2)}%)`;
export const sizeOf = (mag: number, r: number) => (1.6 + Math.max(0, mag) ** 1.75 * 0.62) * Math.max(0.75, r / 380);

export type Shown = { quakes: Quake[]; /** those before it have happened */ upTo: number; /** when each was lit, on the page's clock */ lit: Map<string, number>; picked: Quake | null; home: { lat: number; lon: number; name: string } };
type Place = { lat: number; lon: number };

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
}

export function drawMarks(g: CanvasRenderingContext2D, over: Place, { quakes, upTo, lit, picked, home }: Shown, now: number) {
    const [w, h] = [g.canvas.clientWidth, g.canvas.clientHeight];
    g.clearRect(0, 0, w, h);
    const globe = globeIn(w, h);
    const eye = eyeOver(over);
    const at = (p: Place) => {
        const d = onDisc(eye, p);
        return d && { x: globe.x + d.x * globe.r, y: globe.y - d.y * globe.r };
    };
    for (const q of quakes) {
        if (q.t > upTo) break;
        const p = at(q);
        if (!p) continue;
        const pop = Math.max(0, 1 - (now - (lit.get(q.id) ?? -Infinity)) / POP_MS);
        const r = sizeOf(q.mag, globe.r);
        g.fillStyle = g.strokeStyle = inkOf(q.mag);
        g.globalAlpha = 0.24 + pop * 0.3;
        dot(g, p.x, p.y, r * 1.9 + pop * 4);
        g.fill();
        g.globalAlpha = 0.95;
        dot(g, p.x, p.y, r * (0.72 + pop * 0.5));
        g.fill();
        if (pop > 0) {
            g.globalAlpha = pop;
            g.lineWidth = 1.5;
            dot(g, p.x, p.y, r + (1 - pop) * (12 + q.mag * 9));
            g.stroke();
        }
    }
    g.globalAlpha = 1;
    const [mine, chosen] = [at(home), picked && at(picked)];
    if (chosen && picked) {
        g.strokeStyle = "#fff";
        g.lineWidth = 2;
        dot(g, chosen.x, chosen.y, sizeOf(picked.mag, globe.r) + 6);
        g.stroke();
    }
    if (!mine) return;
    g.fillStyle = "#7dd3fc";
    dot(g, mine.x, mine.y, 4);
    g.fill();
    g.font = "600 13px system-ui, sans-serif";
    g.lineWidth = 3.5;
    g.lineJoin = "round";
    g.strokeStyle = "#000";
    g.strokeText(home.name, mine.x + 9, mine.y + 4.5);
    g.fillStyle = "#e0f2fe";
    g.fillText(home.name, mine.x + 9, mine.y + 4.5);
}

/** The one that's pressed: the nearest near enough, the larger winning where they crowd. */
export function quakeAt(over: Place, { quakes, upTo }: Shown, size: { w: number; h: number }, place: Place) {
    const { r } = globeIn(size.w, size.h);
    const eye = eyeOver(over);
    const to = onDisc(eye, place);
    if (!to) return null;
    let [best, found] = [Infinity, null as Quake | null];
    for (const q of quakes) {
        const d = q.t <= upTo && onDisc(eye, q);
        if (!d) continue;
        const off = Math.hypot(d.x - to.x, d.y - to.y) * r - sizeOf(q.mag, r);
        if (off < Math.min(16, best)) [best, found] = [off, q];
    }
    return found;
}
