import { COUNT, PLANETS, type Pull } from "@/lib/gravity";
import { KINDS, type Kind } from "./windows";

// What a window shows of it all (gravity.tsx): the stars, planets and dust that are over
// this part of the screen, its own and the other windows'.

const DUST_RGB: Record<Kind, string> = { yellow: "255,206,130", blue: "150,205,255", red: "255,142,96", white: "236,232,255" };
const GLOW_RGB: Record<Kind, string> = { yellow: "255,190,95", blue: "105,175,255", red: "255,95,45", white: "225,225,255" };
const WORLDS: Record<Kind, [string, number][]> = {
    yellow: [["mercury", 13], ["venus", 21], ["mars", 17], ["jupiter", 34]],
    blue: [["neptune", 20], ["mars", 15], ["uranus", 25], ["moon", 15]],
    red: [["pluto", 14], ["moon", 17], ["venus", 20], ["saturn", 52]],
    white: [["moon", 14], ["uranus", 19], ["mercury", 16], ["neptune", 28]],
};
const STAR_PX = 104;
const HOLE_PX = 400;
// (the planets' pictures are lit from up and to the left)
const LIT = Math.atan2(-0.5, -0.72);

export type Pictures = Map<string, HTMLImageElement>;
export function loadPictures(): Pictures {
    const all: Pictures = new Map();
    const add = (name: string, src: string) => {
        const im = new Image();
        im.src = src;
        all.set(name, im);
    };
    add("hole", "/gravity/hole.webp");
    KINDS.forEach((k) => add(k, `/gravity/star-${k}.webp`));
    new Set(Object.values(WORLDS).flat().map(([w]) => w)).forEach((w) => add(w, `/lightspeed/${w}.webp`));
    return all;
}

export type System = { kind: Kind; xy: Float32Array; was: Float32Array };
type Ctx = CanvasRenderingContext2D;
/** What everything's drawn with: where, from which pictures, how far this window is across the screen, and what pulls. */
type View = { g: Ctx; pics: Pictures; ox: number; oy: number; t: number; all: Pull[] };

function dust({ g, ox, oy }: View, s: System) {
    g.strokeStyle = `rgba(${DUST_RGB[s.kind]},0.75)`;
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = PLANETS; i < COUNT; i++) {
        const [x, y, u, v] = [s.xy[i * 2], s.xy[i * 2 + 1], s.was[i * 2], s.was[i * 2 + 1]];
        // (one that has started again isn't joined to where it was)
        const far = Math.abs(x - u) + Math.abs(y - v) > 60;
        g.moveTo((far ? x - 1 : u) - ox, (far ? y : v) - oy);
        g.lineTo(x - ox + 0.6, y - oy + 0.6);
    }
    g.stroke();
}

function worlds({ g, pics, ox, oy, all }: View, s: System) {
    WORLDS[s.kind].forEach(([name, size], i) => {
        const im = pics.get(name);
        if (!im?.naturalWidth) return;
        const [x, y] = [s.xy[i * 2], s.xy[i * 2 + 1]];
        const sun = all.reduce((a, b) => (Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b));
        g.save();
        g.translate(x - ox, y - oy);
        g.rotate(Math.atan2(sun.y - y, sun.x - x) - LIT);
        g.drawImage(im, -size / 2, -size / 2, size, size);
        g.restore();
    });
}

function glow({ g, ox, oy }: View, at: Pull, { r, rgb, k }: { r: number; rgb: string; k: number }) {
    const [x, y] = [at.x - ox, at.y - oy];
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `rgba(${rgb},${0.8 * k})`);
    f.addColorStop(0.28, `rgba(${rgb},${0.34 * k})`);
    f.addColorStop(0.6, `rgba(${rgb},${0.08 * k})`);
    f.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A star, drawn out a little toward another that's near. */
function star(view: View, p: Pull, kind: Kind) {
    const { g, pics, ox, oy, t, all } = view;
    const near = all.filter((q) => q !== p).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const pull = near ? Math.max(0, 1 - Math.hypot(near.x - p.x, near.y - p.y) / 460) : 0;
    glow(view, p, { r: STAR_PX * (1.9 + 0.06 * Math.sin(t * 1.3)), rgb: GLOW_RGB[kind], k: 0.75 });
    const im = pics.get(kind);
    if (!im?.naturalWidth) return;
    g.save();
    g.translate(p.x - ox, p.y - oy);
    if (near) g.rotate(Math.atan2(near.y - p.y, near.x - p.x));
    g.scale(1 + pull * 0.34, 1 - pull * 0.13);
    g.drawImage(im, -STAR_PX / 2, -STAR_PX / 2, STAR_PX, STAR_PX);
    g.restore();
}

function hole(view: View, p: Pull) {
    glow(view, p, { r: HOLE_PX * 0.7, rgb: "255,150,80", k: 0.4 });
    const im = view.pics.get("hole");
    if (im?.naturalWidth) view.g.drawImage(im, p.x - view.ox - HOLE_PX / 2, p.y - view.oy - HOLE_PX / 3, HOLE_PX, (HOLE_PX * 2) / 3);
}

export type Frame = { w: number; h: number; ox: number; oy: number; moved: [number, number]; t: number; all: Pull[]; systems: System[]; kindOf: (id: string) => Kind };

export function drawFrame(g: Ctx, trail: Ctx, pics: Pictures, f: Frame) {
    // the dust on its own sheet, fading, so each leaves a trail (and moved along when the window is)
    const [k, sheet] = [g.canvas.width / f.w, trail.canvas];
    trail.setTransform(1, 0, 0, 1, 0, 0);
    if (f.moved[0] || f.moved[1]) {
        trail.globalCompositeOperation = "copy";
        trail.drawImage(sheet, -f.moved[0] * k, -f.moved[1] * k);
    }
    trail.globalCompositeOperation = "destination-out";
    trail.fillStyle = "rgba(0,0,0,0.075)";
    trail.fillRect(0, 0, sheet.width, sheet.height);
    trail.globalCompositeOperation = "lighter";
    trail.setTransform(k, 0, 0, k, 0, 0);
    const view: View = { g, pics, ox: f.ox, oy: f.oy, t: f.t, all: f.all };
    f.systems.forEach((s) => dust({ ...view, g: trail }, s));

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.drawImage(sheet, 0, 0);
    g.setTransform(k, 0, 0, k, 0, 0);
    for (const p of f.all) {
        if (p.hole) hole(view, p);
        else star(view, p, f.kindOf(p.ids[0]));
    }
    f.systems.forEach((s) => worlds(view, s));
}
