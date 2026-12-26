import { isCalm } from "@/lib/motion";
import { ACROSS, ROWS, SEATS, type Look, type Sale } from "@/lib/tickets";

// The house and the crowd at its door, drawn: a dot to a seat, and a dot to a person.

const INK: Record<Look, string> = { free: "#2dd4bf", held: "#fbbf24", sold: "#39414c", yours: "#ffffff", twice: "#f43f5e" };
const LOOKS: Look[] = ["free", "held", "sold", "yours", "twice"];
const AISLES = [7, 22]; // after so many seats
const POP_MS = 420;
const SEATED = 0.7; // how much of the picture is the house; the rest is the crowd

type Size = { w: number; h: number };
/** Where a seat is, and how far apart they are. */
function plan({ w, h }: Size) {
    const gap = Math.min((w - 24) / (ACROSS + 2.4), (h * SEATED - 64) / (ROWS + 1.6));
    const at = (s: number) => {
        const [r, c] = [Math.floor(s / ACROSS), s % ACROSS];
        const x = c - (ACROSS - 1) / 2;
        const aisle = c < AISLES[0] ? -0.9 : c >= AISLES[1] ? 0.9 : 0;
        // (the rows bend round the stage)
        return { x: w / 2 + (x + aisle) * gap, y: 58 + (r + 1.4 - (x / (ACROSS / 2)) ** 2 * 1.4) * gap };
    };
    return { gap, at };
}
/** The seat that was pressed, if one's near enough. */
export function seatNear(size: Size, x: number, y: number, isFree: (s: number) => boolean) {
    const { gap, at } = plan(size);
    let [best, found] = [gap * 1.5, null as number | null];
    for (let s = 0; s < SEATS; s++) {
        const p = at(s);
        const d = Math.hypot(p.x - x, p.y - y) + (isFree(s) ? 0 : gap * 0.6);
        if (d < best) [best, found] = [d, s];
    }
    return found;
}

function drawStage(g: CanvasRenderingContext2D, { w, h }: Size, t: number) {
    const wide = Math.min(w * 0.56, 420);
    g.globalCompositeOperation = "lighter";
    for (const [i, ink] of ["45,212,191", "251,191,36", "244,114,182", "96,165,250"].entries()) {
        const lean = Math.sin(t / 1900 + i * 1.7) * 0.5;
        const x = w / 2 + (i - 1.5) * wide * 0.24;
        const beam = g.createLinearGradient(x, 20, x + lean * h * 0.5, h * SEATED);
        beam.addColorStop(0, `rgba(${ink},.26)`);
        beam.addColorStop(1, `rgba(${ink},0)`);
        g.fillStyle = beam;
        g.beginPath();
        g.moveTo(x - 4, 22);
        g.lineTo(x + 4, 22);
        g.lineTo(x + lean * h * 0.5 + 70, h * SEATED);
        g.lineTo(x + lean * h * 0.5 - 70, h * SEATED);
        g.fill();
    }
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#e7e5e4";
    g.beginPath();
    g.roundRect(w / 2 - wide / 2, 8, wide, 26, 8);
    g.fill();
    g.fillStyle = "#0b0d10";
    g.font = "600 14px system-ui, sans-serif";
    g.textAlign = "center";
    g.fillText("Stage", w / 2, 26);
}

const dots = (g: CanvasRenderingContext2D, ink: string, all: { x: number; y: number; r: number }[]) => {
    g.fillStyle = ink;
    g.beginPath();
    for (const { x, y, r } of all) {
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, 7);
    }
    g.fill();
};

/** The line to the door, winding back and forth; you're the white one. */
function drawQueue(g: CanvasRenderingContext2D, { w, h }: Size, waiting: number, ahead: number | null) {
    const [top, step] = [h * SEATED + 36, 11];
    const across = Math.floor((Math.min(w, 760) - 40) / step);
    const rows = Math.max(1, Math.floor((h - top - 16) / 13));
    const shown = Math.min(across * rows, Math.ceil(waiting));
    const left = w / 2 - ((across - 1) * step) / 2;
    const at = (k: number) => {
        const r = Math.floor(k / across);
        const c = r % 2 ? across - 1 - (k % across) : k % across;
        return { x: left + c * step, y: top + r * 13, r: 3 };
    };
    const me = ahead === null ? -1 : Math.min(shown - 1, ahead);
    dots(g, "#64748b", Array.from({ length: shown }, (_, k) => k).filter((k) => k !== me).map(at));
    if (me < 0) return;
    const p = at(me);
    dots(g, "rgba(255,255,255,.25)", [{ ...p, r: 9 }]);
    dots(g, "#fff", [{ ...p, r: 4.5 }]);
}

/** No line at all: everybody at the door at once, and most of them turned back. */
function drawMob(g: CanvasRenderingContext2D, { w, h }: Size, waiting: number, t: number) {
    const many = Math.min(420, waiting);
    const [top, still] = [h * SEATED + 34, isCalm()];
    const all = Array.from({ length: many }, (_, k) => {
        const [a, b] = [(k * 0.618034) % 1, (k * 0.754878) % 1];
        const push = still ? 0 : Math.sin(t / 170 + k * 2.4) * 5;
        return { x: w / 2 + (a - 0.5) * Math.min(w - 40, 760) + push, y: top + b * (h - top - 16) + push * 0.6, r: 3, red: !still && Math.sin(t / 260 + k * 5.1) > 0.75 };
    });
    dots(g, "#64748b", all.filter((d) => !d.red));
    dots(g, "#f43f5e", all.filter((d) => d.red));
}

/** Draws a sale as it stands; an empty house before there's one. */
export function makeHall(canvas: HTMLCanvasElement) {
    const g = canvas.getContext("2d");
    const was: Look[] = new Array<Look>(SEATS).fill("free");
    const since = new Array<number>(SEATS).fill(-Infinity);
    return (sale: Sale | null, crowd: number, t: number) => {
        const [w, h, k] = [canvas.clientWidth, canvas.clientHeight, Math.min(2, window.devicePixelRatio || 1)];
        if (!g || !w) return;
        if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) Object.assign(canvas, { width: Math.round(w * k), height: Math.round(h * k) });
        g.setTransform(k, 0, 0, k, 0, 0);
        g.clearRect(0, 0, w, h);
        drawStage(g, { w, h }, isCalm() ? 0 : t);
        const { gap, at } = plan({ w, h });
        const by = Object.fromEntries(LOOKS.map((l) => [l, [] as { x: number; y: number; r: number }[]])) as Record<Look, { x: number; y: number; r: number }[]>;
        for (let s = 0; s < SEATS; s++) {
            const look = sale?.seat(s) ?? "free";
            if (look !== was[s]) [was[s], since[s]] = [look, t];
            const pop = Math.max(0, 1 - (t - since[s]) / POP_MS);
            by[look].push({ ...at(s), r: gap * (look === "yours" ? 0.46 : 0.36) * (1 + pop * 0.7) });
        }
        LOOKS.forEach((l) => dots(g, INK[l], by[l]));
        const you = sale?.you();
        const waiting = sale ? sale.counts().waiting : crowd;
        if (sale && !sale.guard.queue) drawMob(g, { w, h }, waiting, t);
        else drawQueue(g, { w, h }, waiting, you?.where === "waiting" ? you.ahead : null);
    };
}
