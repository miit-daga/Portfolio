import { onBeat } from "@/lib/calm";

// Plays the idle alien's movements (idle-alien.tsx). Each is a run of pictures of
// one 3D creature, path traced beforehand and packed into sheets; alien.json says
// where each picture is on its sheet, and where his left hand is on the picture
// (for the torch). Where he walks or runs, the picture shown comes from the
// ground he has covered, never from the clock, so his feet stay where he puts them.

type Clip = "walk" | "turn" | "idle" | "wave" | "scare" | "away" | "run" | "back" | "stroll" | "lift" | "hang" | "tip";
type Part = "a" | "b" | "c";
type Meta = { w: number; h: number; clips: Record<Clip, { s: Part; f: number[][]; t: number[][] }> };

const TALL = 152; // a picture's height on the page: he's 132 of it
const UNIT = TALL / 1.58; // one of the model's own units (he's 1.37 of them)
const ACROSS = 0.94; // he's drawn turned a little towards you, so a stride covers less of the screen
const STRIDE = { walk: 0.8 * UNIT * ACROSS, stroll: 0.8 * UNIT * ACROSS, run: 1.25 * UNIT * ACROSS, tip: 0.56 * UNIT * ACROSS };
const PASSING = 0.31; // one foot down and the other going by it: where a walk ends, and begins
const SPEED = { walk: 96, stroll: 88, run: 290, tip: 62 }; // px a second
const FPS: Partial<Record<Clip, number>> = { turn: 17, idle: 9, wave: 13, scare: 26, away: 20, back: 16, lift: 9, hang: 7 };
const FADE_MS = 130; // from one movement into the next
const PAD = 80; // room around the picture for the torch's light

let meta: Meta | null = null;
const sheets: Partial<Record<Part, HTMLImageElement>> = {};
const coming: Partial<Record<Part, Promise<void>>> = {};
let metaComing: Promise<void> | null = null;

const sheet = (p: Part) =>
    (coming[p] ??= new Promise<void>((done, fail) => {
        const img = new Image();
        img.onload = () => {
            sheets[p] = img;
            // (unpacked now, so his first step isn't late)
            img.decode().then(done, () => done());
        };
        img.onerror = () => {
            delete coming[p];
            fail(new Error("no sheet"));
        };
        img.src = `/hero/alien-${p}.webp`;
    }));

/** His pictures, and the tiptoeing ones for the night. False when they can't be had, or the visitor is saving data. */
export async function loadAlien(night: boolean): Promise<boolean> {
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return false;
    try {
        metaComing ??= fetch("/hero/alien.json")
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error("no list"))))
            .then((d: Meta) => void (meta = d));
        await Promise.all([metaComing, sheet("a"), sheet("b"), night ? sheet("c") : null]);
        return true;
    } catch {
        metaComing = meta ? metaComing : null;
        return false;
    }
}

type Shown = { clip: Clip; frame: number };
type Walk = { clip: "walk" | "stroll" | "run" | "tip"; from: number; to: number; gone: number; v: number; phase: number; stops: boolean };

/** Draws the torch in his hand, and its light. */
function torch(c: CanvasRenderingContext2D, x: number, y: number, angle: number) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const light = c.createRadialGradient(9, 0, 1, 9, 0, 74);
    light.addColorStop(0, "rgba(255,238,190,0.75)");
    light.addColorStop(0.25, "rgba(255,226,150,0.26)");
    light.addColorStop(1, "rgba(255,220,140,0)");
    c.globalCompositeOperation = "lighter";
    c.fillStyle = light;
    c.beginPath();
    c.moveTo(8, -2);
    c.lineTo(76, -27);
    c.quadraticCurveTo(86, 0, 76, 27);
    c.lineTo(8, 2);
    c.fill();
    c.globalCompositeOperation = "source-over";
    const metal = c.createLinearGradient(0, -2.4, 0, 2.4);
    metal.addColorStop(0, "#d4dae2");
    metal.addColorStop(0.45, "#707a87");
    metal.addColorStop(1, "#262c35");
    c.fillStyle = metal;
    c.fillRect(-6, -1.8, 12, 3.6);
    c.fillRect(5, -2.6, 4, 5.2);
    c.fillStyle = "#fffbe8";
    c.fillRect(8.6, -2.1, 1, 4.2);
    c.restore();
}

export function createAlien(canvas: HTMLCanvasElement, place: (x: number) => void, x0: number, night: boolean) {
    const m = meta!;
    const c = canvas.getContext("2d")!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const k = TALL / m.h;
    const W = m.w * k + PAD * 2;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round((TALL + 40) * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${TALL + 40}px`;
    canvas.style.marginBottom = "-40px";

    let x = x0;
    let shown: Shown = { clip: night ? "tip" : "walk", frame: 0 };
    let before: (Shown & { at: number }) | null = null;
    let began = performance.now();
    let last = began;
    let loops = false;
    let walk: Walk | null = null;
    let then: (() => void) | undefined;

    const draw = ({ clip, frame }: Shown, much: number) => {
        const { s, f } = m.clips[clip];
        const img = sheets[s];
        const at = f[((frame % f.length) + f.length) % f.length];
        if (!img || !at || much <= 0) return;
        c.globalAlpha = much;
        c.drawImage(img, at[0], at[1], at[2], at[3], PAD + at[4] * k, at[5] * k, at[2] * k, at[3] * k);
    };
    /** Between two pictures it's partly each: the slow movements stay smooth. */
    const blend = ({ clip, frame }: Shown, much: number) => {
        const slow = clip === "idle" || clip === "hang";
        const i = slow ? Math.floor(frame) : Math.round(frame);
        const part = slow ? frame - i : 0;
        draw({ clip, frame: i }, much * (1 - part));
        draw({ clip, frame: i + 1 }, much * part);
    };
    const paint = (now: number) => {
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, W, TALL + 40);
        const mixed = before ? Math.min(1, (now - before.at) / FADE_MS) : 1;
        // (added together, so that two halves make a whole, with no see-through moment)
        c.globalCompositeOperation = "lighter";
        if (before) blend(before, 1 - mixed);
        blend(shown, mixed);
        c.globalAlpha = 1;
        if (mixed >= 1) before = null;
        if (!night) return;
        const t = m.clips[shown.clip].t;
        const [hx, hy, angle] = t[Math.min(t.length - 1, Math.round(shown.frame) % t.length)];
        torch(c, PAD + hx * m.w * k, hy * TALL, angle);
    };

    /** On along the ground: up to speed, and easing off if he's going to stop there. */
    const onward = (w: Walk, dt: number) => {
        const far = Math.abs(w.to - w.from);
        const top = SPEED[w.clip];
        w.v = Math.min(top, w.v + top * (w.clip === "run" ? 2.6 : 2) * dt);
        if (w.stops) w.v = Math.min(w.v, Math.max(top * 0.3, Math.sqrt(2 * top * 1.6 * Math.max(0, far - w.gone))));
        w.gone = Math.min(far, w.gone + w.v * dt);
        x = w.from + Math.sign(w.to - w.from) * w.gone;
        place(x);
        const n = m.clips[w.clip].f.length;
        shown = { clip: w.clip, frame: ((((w.phase + w.gone / STRIDE[w.clip]) % 1) + 1) % 1) * n };
        return w.gone >= far;
    };
    const step = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        let over = false;
        if (walk) over = onward(walk, dt);
        else {
            const n = m.clips[shown.clip].f.length;
            const f = ((now - began) / 1000) * (FPS[shown.clip] ?? 12);
            over = !loops && f >= n - 1;
            shown = { clip: shown.clip, frame: loops ? f % n : Math.min(f, n - 1) };
        }
        paint(now);
        if (over && then) {
            const go = then;
            then = undefined;
            go();
        }
    };
    const undo = onBeat(step, () => !!walk || !!before || (!loops && !!then));

    const change = (clip: Clip, done?: () => void, loop = false) => {
        const now = performance.now();
        if (!(shown.clip === clip && loops && loop)) before = { ...shown, at: now };
        shown = { clip, frame: 0 };
        began = now;
        loops = loop;
        walk = null;
        then = done;
    };
    const set = (clip: Walk["clip"], to: number, stops: boolean, done: () => void) => {
        change(clip, done);
        const far = Math.abs(to - x);
        // arriving, he's to stop with his feet passing; leaving, he starts from there
        walk = { clip, from: x, to, gone: 0, v: stops ? SPEED[clip] : 0, phase: stops ? PASSING - far / STRIDE[clip] : PASSING, stops };
    };
    place(x);
    if (night) canvas.dataset.night = "";
    return {
        play: (clip: Clip, done?: () => void) => change(clip, done),
        loop: (clip: Clip) => change(clip, undefined, true),
        walkTo: (to: number, done: () => void) => set(night ? "tip" : "walk", to, true, done),
        runTo: (to: number, done: () => void) => set("run", to, false, done),
        strollTo: (to: number, done: () => void) => set("stroll", to, false, done),
        dispose: undo,
    };
}
export type AlienPlayer = ReturnType<typeof createAlien>;
