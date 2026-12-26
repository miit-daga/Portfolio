import { apart, onScreen, starAt, through, toward, wayTo, type Basis, type Turn, type V3, type View } from "@/lib/telescope";
import { PICTURES, type Names, type Thing } from "./things";

// What's written over the sky (paint.ts): the constellations, names, the planets
// themselves, the points of the compass, and the ring in the middle that finds things.

const WINDS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
export type Chart = { g: CanvasRenderingContext2D; view: View; basis: Basis; turn: Turn; font: string };
/** What GSAP moves: the ring closing on what's found (0 to 1), and how strongly the figures are drawn. */
export type Marks = { ring: number; figures: number };

export function loadPictures() {
    const all = new Map<string, HTMLImageElement>();
    for (const src of PICTURES) all.set(src, Object.assign(new Image(), { src }));
    return all;
}

/** Where something is on the screen; null if it isn't on it. */
const seen = (c: Chart, v: V3) => {
    const p = onScreen(v, c.basis, c.view);
    const [across, down] = [Math.abs(p.x - c.view.w / 2), Math.abs(p.y - c.view.h / 2)];
    return p.front > 0.1 && across < c.view.w / 2 + 80 && down < c.view.h / 2 + 80 ? p : null;
};

function write(c: Chart, text: string, x: number, y: number, { size = 13, colour = "#d4d4d4", weight = 400 } = {}) {
    c.g.font = `${weight} ${size}px ${c.font}`;
    c.g.fillStyle = colour;
    c.g.fillText(text, x, y);
}

/** A line through the stars, as far as it's in front. (Its places in turn: ra, dec, ra, dec.) */
function trace(c: Chart, line: number[]) {
    for (let i = 0; i < line.length; i += 2) {
        const p = onScreen(through(c.turn, starAt(line[i], line[i + 1])), c.basis, c.view);
        if (p.front < 0.1) return;
        c.g[i ? "lineTo" : "moveTo"](p.x, p.y);
    }
}

export function drawFigures(c: Chart, names: Names, strength: number) {
    const { g } = c;
    g.textAlign = "center";
    g.lineWidth = 1;
    for (const f of names.figures) {
        const at = through(c.turn, starAt(...f.at));
        if (apart(at, c.basis.ahead) > 75) continue;
        const dim = strength * (at[2] < 0 ? 0.3 : 1);
        g.strokeStyle = `rgba(125,211,252,${0.3 * dim})`;
        g.beginPath();
        for (const line of f.lines) trace(c, line);
        g.stroke();
        const p = seen(c, at);
        if (p) write(c, f.name, p.x, p.y, { size: 12, colour: `rgba(125,211,252,${0.6 * dim})` });
    }
}

export function drawHorizon(c: Chart) {
    c.g.textAlign = "center";
    WINDS.forEach((w, i) => {
        const p = seen(c, toward(i * 45, 0));
        if (p) write(c, w, p.x, p.y + 5, { size: i % 2 ? 13 : 17, colour: i % 2 ? "#a3b8b8" : "#ccfbf1", weight: 600 });
    });
}

/** The dark part of a face: its limb on one side, the edge of night on the other. `way`: where the Sun is, on the screen. */
export function shade(g: CanvasRenderingContext2D, { x, y, r }: { x: number; y: number; r: number }, lit: number, way: number) {
    if (lit > 0.985) return;
    g.save();
    g.translate(x, y);
    g.rotate(way);
    g.beginPath();
    g.arc(0, 0, r + 0.6, Math.PI / 2, (3 * Math.PI) / 2);
    const bulge = (1 - 2 * lit) * r;
    g.ellipse(0, 0, Math.abs(bulge), r + 0.6, 0, -Math.PI / 2, Math.PI / 2, bulge < 0);
    g.fillStyle = "rgba(5,7,11,0.9)";
    g.fill();
    g.restore();
}

/** Which way the Sun is from something, on the screen. */
export function sunward(t: Thing, sun: V3, basis: Basis) {
    const k = t.v[0] * sun[0] + t.v[1] * sun[1] + t.v[2] * sun[2];
    return wayTo([sun[0] - t.v[0] * k, sun[1] - t.v[1] * k, sun[2] - t.v[2] * k], basis);
}

/** Its name beside it: for the brighter stars, and for one that's pointed out, with a ring. */
function name(c: Chart, t: Thing, p: { x: number; y: number }) {
    const star = t.kind === "star";
    if (star && !t.marked && t.px <= 8.4) return;
    if (t.marked) {
        c.g.strokeStyle = "#fde68a";
        c.g.lineWidth = 1.6;
        c.g.beginPath();
        c.g.arc(p.x, p.y, 11, 0, 7);
        c.g.stroke();
    }
    // (clear of the ring in the middle, when it's in it)
    const ringed = Math.hypot(p.x - c.view.w / 2, p.y - c.view.h / 2) < 34;
    const beside = t.marked ? 17 : star ? 9 : t.px / 2 + 7;
    c.g.textAlign = "left";
    write(c, t.id, ringed ? c.view.w / 2 + 50 : p.x + beside, p.y + 4, star && !t.marked ? { size: 12, colour: "#b8c0cc" } : { size: 14, colour: t.marked ? "#fde68a" : "#fff", weight: 600 });
}

function drawThing(c: Chart, t: Thing, sun: V3, pictures: Map<string, HTMLImageElement>) {
    const p = seen(c, t.v);
    if (!p) return;
    const { g } = c;
    const im = t.picture && pictures.get(t.picture);
    g.globalAlpha = t.v[2] < 0 ? 0.35 : 1;
    if (im && im.complete && im.naturalWidth) g.drawImage(im, p.x - t.px / 2, p.y - (t.px * im.naturalHeight) / im.naturalWidth / 2, t.px, (t.px * im.naturalHeight) / im.naturalWidth);
    if (t.kind === "moon") shade(g, { x: p.x, y: p.y, r: t.px / 2 }, t.lit, sunward(t, sun, c.basis));
    if (t.kind === "station") {
        g.fillStyle = "#fff";
        g.shadowColor = "#fde68a";
        g.shadowBlur = 14;
        g.fillRect(p.x - 7, p.y - 1.2, 14, 2.4);
        g.fillRect(p.x - 1.5, p.y - 4, 3, 8);
        g.shadowBlur = 0;
    }
    name(c, t, p);
    g.globalAlpha = 1;
}
export function drawThings(c: Chart, things: Thing[], pictures: Map<string, HTMLImageElement>) {
    const sun = things.find((t) => t.kind === "sun")?.v ?? c.basis.up;
    for (const t of [...things].reverse()) drawThing(c, t, sun, pictures);
}

/** The ring in the middle; closed and warm round what it has found. */
export function drawRing({ g, view }: Chart, { ring }: Marks) {
    const [x, y, r] = [view.w / 2, view.h / 2, 46 - 10 * ring];
    g.lineWidth = 1.5 + ring;
    g.strokeStyle = `rgba(${Math.round(204 + 47 * ring)},${Math.round(251 - 60 * ring)},${Math.round(241 - 205 * ring)},${0.4 + 0.55 * ring})`;
    for (let i = 0; i < 4; i++) {
        const [a, gap] = [(i * Math.PI) / 2 + ring * 0.785, 0.5 - 0.3 * ring];
        g.beginPath();
        g.arc(x, y, r, a + gap / 2, a + Math.PI / 2 - gap / 2);
        g.stroke();
    }
}

/** Which way to turn to what's being looked for, on the ring's edge, and how far. */
export function drawArrow(c: Chart, t: Thing) {
    const { g, view } = c;
    const off = apart(t.v, c.basis.ahead);
    if (off < 7) return;
    const way = wayTo(t.v, c.basis);
    g.save();
    g.translate(view.w / 2 + Math.cos(way) * 74, view.h / 2 + Math.sin(way) * 74);
    g.rotate(way);
    g.fillStyle = "#fbbf24";
    g.beginPath();
    g.moveTo(17, 0);
    g.lineTo(-6, -11);
    g.lineTo(-1, 0);
    g.lineTo(-6, 11);
    g.fill();
    g.restore();
    g.textAlign = "center";
    write(c, `${t.id} · ${Math.round(off)}°`, view.w / 2, view.h / 2 + (Math.sin(way) > 0.2 ? -66 : 80), { size: 14, colour: "#fde68a", weight: 600 });
}

/** What's in the ring: the nearest thing to the middle, stars giving way to the rest. */
export function inRing(things: Thing[], ahead: V3): Thing | null {
    let [best, least]: [Thing | null, number] = [null, 5];
    for (const t of things) {
        const off = apart(t.v, ahead) + (t.kind === "star" && !t.marked ? 1.6 : 0);
        if (off < least) [best, least] = [t, off];
    }
    return best;
}
