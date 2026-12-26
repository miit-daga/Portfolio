import { SIDE, inksOf, unpack, type Line, type Point } from "@/lib/drawing";

// How a line looks on the paper: ink from a nib, which starts fine, swells where the hand
// was slow (in the bends) and runs thin at the end; its edges a little darker, as ink dries.

const NIB = 17; // half its width at the widest, in steps of the paper
const SMOOTH = 5; // steps drawn between two points kept

export type Inked = { line: Line; pts: Point[]; curve: Point[]; hex: string };

/** A smooth curve through the points (Catmull and Rom's). */
function curveOf(p: Point[]): Point[] {
    const at = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
    const out: Point[] = [];
    for (let i = 0; i < p.length - 1; i++) {
        const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        for (let k = 0; k < SMOOTH; k++) {
            const t = k / SMOOTH;
            const on = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3);
            out.push([on(0), on(1)]);
        }
    }
    return [...out, p[p.length - 1]];
}

export function inked(line: Line, month: string): Inked {
    const pts = unpack(line.path);
    return { line, pts, curve: curveOf(pts), hex: inksOf(month)[line.ink]?.hex ?? "#333333" };
}
/** A line still being drawn. */
export const wet = (pts: Point[], hex: string): Pick<Inked, "curve" | "hex"> => ({ curve: pts.length > 2 ? curveOf(pts) : pts, hex });

/** The outline of its ink, as far as it has been drawn (0 to 1), in the canvas's own pixels. */
function outline(curve: Point[], done: number, k: number, wide: number) {
    const last = Math.max(1, Math.round((curve.length - 1) * done));
    const [left, right]: [Point[], Point[]] = [[], []];
    let slow = 0.5;
    for (let i = 0; i <= last; i++) {
        const [a, b, c] = [curve[Math.max(0, i - 1)], curve[i], curve[Math.min(curve.length - 1, i + 1)]];
        const [dx, dy] = [c[0] - a[0], c[1] - a[1]];
        const long = Math.hypot(dx, dy) || 1;
        // (how sharply it turns here: that's where a hand slows down)
        const turn = Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (long * long);
        slow += (Math.min(1, 0.35 + turn * 9) - slow) * 0.2;
        const ends = Math.min(1, 0.3 + i / 9, 0.22 + (last - i) / 12);
        const w = NIB * wide * (0.55 + 0.45 * slow) * ends;
        const [nx, ny] = [(-dy / long) * w, (dx / long) * w];
        left.push([(b[0] + nx) * k, (b[1] + ny) * k]);
        right.push([(b[0] - nx) * k, (b[1] - ny) * k]);
    }
    const path = new Path2D();
    [...left, ...right.reverse()].forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    return path;
}

/** Puts a line on a canvas; where it crosses others, both inks show. */
export function drawInk(g: CanvasRenderingContext2D, { curve, hex }: Pick<Inked, "curve" | "hex">, done = 1, wide = 1) {
    if (curve.length < 2 || done <= 0) return;
    const k = g.canvas.width / SIDE;
    // (on a small sheet the pen is a little broader, or it would be a hair)
    const path = outline(curve, done, k, wide * Math.max(1, 0.75 / (NIB * k)));
    g.save();
    g.globalCompositeOperation = "multiply";
    g.lineJoin = "round";
    g.fillStyle = g.strokeStyle = hex;
    g.globalAlpha = 0.86;
    g.fill(path);
    g.globalAlpha = 0.3;
    g.lineWidth = Math.max(0.6, k * 5);
    g.stroke(path);
    g.restore();
}

/** The canvas as sharp as the screen, and blank. */
export function blank(cv: HTMLCanvasElement) {
    const side = Math.round(cv.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
    Object.assign(cv, { width: side, height: side });
    return cv.getContext("2d");
}
