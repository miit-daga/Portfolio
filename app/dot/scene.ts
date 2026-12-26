import { ATOM, NUCLEUS, PHOTOS, PROTON, packNucleus } from "@/lib/dot";

// Everything on the way into a dot, drawn at its true size for however much is in view:
// the lamps, the hair across them, the photographs one inside another, and past what can be
// photographed, the haze of an atom, its nucleus, and one proton of it.

type G = CanvasRenderingContext2D;
export type Colour = [r: number, g: number, b: number];
/** `view`: metres across the narrower way. `hair`: how far the hair has fallen into place. */
export type Seen = { view: number; dot: number; colour: Colour; hair: number; seconds: number };
/** `k`: pixels to a metre; `x`, `y`: where on the screen it all goes in. */
type Frame = { w: number; h: number; k: number; x: number; y: number };

const smooth = (from: number, to: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
};
/** 0 till so much is in view, and 1 by the time only so much is: by how many times, not how far. */
const nearing = (view: number, from: number, to: number) => smooth(Math.log(from), Math.log(to), Math.log(view));

function sheet(w: number, h = w) {
    const cv = document.createElement("canvas");
    [cv.width, cv.height] = [w, h];
    return { cv, g: cv.getContext("2d") as G };
}

// ---- the lamps ---------------------------------------------------------------------------

const CELL = 240;
/** One dot's three lamps, as they're lit. */
function lampsOf(g: G, colour: Colour) {
    g.fillStyle = "#050506";
    g.fillRect(0, 0, CELL, CELL);
    colour.forEach((lit, i) => {
        const [x, y, w, h] = [12 + i * 76, 14, 64, 212];
        const rgb = [0, 1, 2].map((c) => (c === i ? 255 : 26 + (i === 2 && c === 1 ? 50 : 0)));
        const at = (bright: number) => `rgb(${rgb.map((v) => Math.round(v * bright)).join(",")})`;
        const glow = g.createLinearGradient(0, y, 0, y + h);
        const bright = 0.045 + 0.955 * lit;
        [[0, 0.8], [0.5, 1], [1, 0.8]].forEach(([t, v]) => glow.addColorStop(t, at(bright * v)));
        g.fillStyle = glow;
        g.beginPath();
        g.roundRect(x, y, w, h, 12);
        g.fill();
    });
}

function makeLamps() {
    const { cv, g } = sheet(CELL);
    let was = "";
    let pattern: CanvasPattern | null = null;
    return (to: G, f: Frame, { dot, colour, view }: Seen) => {
        // from far off, only the colour they make together
        const far = colour.map((v) => Math.round(255 * v * 0.92));
        to.fillStyle = `rgb(${far.join(",")})`;
        to.fillRect(0, 0, f.w, f.h);
        const side = dot * f.k;
        const near = smooth(3.5, 14, side);
        if (near <= 0) return;
        if (was !== colour.join() || !pattern) {
            lampsOf(g, colour);
            pattern = to.createPattern(cv, "repeat");
            was = colour.join();
        }
        if (!pattern) return;
        pattern.setTransform(new DOMMatrix([side / CELL, 0, 0, side / CELL, f.x - side / 2, f.y - side / 2]));
        to.globalAlpha = near * (view > 0 ? 1 : 0);
        to.fillStyle = pattern;
        to.fillRect(0, 0, f.w, f.h);
        to.globalAlpha = 1;
    };
}

// ---- the photographs ---------------------------------------------------------------------

type Photo = { im: HTMLImageElement; soft: HTMLCanvasElement | null };
/** A photograph with its edges faded away, so it can come up out of the one before. */
function load(name: string, faded: boolean, onCome: () => void): Photo {
    const photo: Photo = { im: new Image(), soft: null };
    photo.im.onload = () => {
        const { cv, g } = sheet(photo.im.naturalWidth, photo.im.naturalHeight);
        g.drawImage(photo.im, 0, 0);
        if (faded) {
            const r = cv.width / 2;
            const edge = g.createRadialGradient(r, r, r * 0.55, r, r, r);
            edge.addColorStop(0, "#000");
            edge.addColorStop(1, "transparent");
            g.globalCompositeOperation = "destination-in";
            g.fillStyle = edge;
            g.fillRect(0, 0, cv.width, cv.height);
        }
        photo.soft = cv;
        onCome();
    };
    photo.im.src = `/dot/${name}.webp`;
    return photo;
}

const TILT = -0.22;
function drawHair(g: G, f: Frame, { soft }: Photo, { hair, view }: Seen) {
    const shown = hair * (1 - nearing(view, 4.5e-5, 2.8e-5));
    if (!soft || shown <= 0.002) return;
    const [w, h] = [PHOTOS.hair * f.k, (PHOTOS.hair * f.k * soft.height) / soft.width];
    g.save();
    g.globalAlpha = Math.min(1, shown * 1.6);
    g.translate(f.x, f.y - (1 - hair) * f.h * 0.9);
    g.rotate(TILT - (1 - hair) * 0.5);
    // (end to end, every other one turned round, so they meet)
    const many = Math.ceil(Math.hypot(f.w, f.h) / w / 2) + 1;
    for (let i = -many; i <= many; i++) {
        g.save();
        g.translate(i * w, 0);
        if (i % 2) g.scale(-1, 1);
        g.drawImage(soft, -w / 2 - 0.5, -h / 2, w + 1, h);
        g.restore();
    }
    g.restore();
}

const INSIDE = ["blood", "coli", "virus", "gold"] as const;
function drawPhotos(g: G, f: Frame, photos: Record<string, Photo>, { view }: Seen) {
    INSIDE.forEach((name, i) => {
        const wide = PHOTOS[name];
        const next = INSIDE[i + 1] ? PHOTOS[INSIDE[i + 1]] : ATOM * 4;
        const shown = nearing(view, wide * 5, wide * 1.25) * (1 - nearing(view, next * 1.6, next * 0.75));
        const { soft } = photos[name];
        if (shown <= 0.002) return;
        // what it comes up out of goes dark behind it
        g.fillStyle = `rgba(4,4,6,${nearing(view, wide * 3.4, wide * 1.1) * (shown > 0 ? 1 : 0)})`;
        g.fillRect(0, 0, f.w, f.h);
        if (!soft) return;
        const side = wide * f.k * 1.15;
        g.globalAlpha = shown;
        g.drawImage(soft, f.x - side / 2, f.y - side / 2, side, side);
        g.globalAlpha = 1;
    });
}

// ---- where no photograph goes --------------------------------------------------------------

const MANY = 5200;
type Mote = { x: number; y: number; deep: number };
/** Somewhere an electron might be: near the middle most often, in shells. */
function mote(): Mote {
    const shell = [0.09, 0.2, 0.36, 0.6, 1][Math.floor(Math.random() ** 0.62 * 5)];
    const r = ATOM * 0.62 * Math.max(0.004, shell + (Math.random() + Math.random() - 1) * shell * 0.7);
    const [a, c] = [Math.random() * Math.PI * 2, Math.random() * 2 - 1];
    const s = Math.sqrt(1 - c * c);
    return { x: Math.cos(a) * s * r, y: Math.sin(a) * s * r, deep: (c + 1) / 2 };
}
function drawHaze(g: G, f: Frame, motes: Mote[], { view }: Seen) {
    const shown = nearing(view, ATOM * 7, ATOM * 2.4) * (1 - nearing(view, NUCLEUS * 4, NUCLEUS * 1.6));
    if (shown <= 0) return;
    // (never still: at every frame some of them are somewhere else)
    for (let i = 0; i < MANY * 0.06; i++) motes[Math.floor(Math.random() * MANY)] = mote();
    const size = Math.min(3.4, Math.max(1.6, (ATOM * f.k) / 230));
    g.globalCompositeOperation = "lighter";
    const cloud = ATOM * 0.55 * f.k;
    if (cloud < f.w * 3) {
        const glow = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, cloud);
        [[0, 0.34], [0.2, 0.16], [0.6, 0.05], [1, 0]].forEach(([t, v]) => glow.addColorStop(t, `rgba(110,160,255,${v * shown})`));
        g.fillStyle = glow;
        g.fillRect(f.x - cloud, f.y - cloud, cloud * 2, cloud * 2);
    }
    for (const m of motes) {
        const [x, y] = [f.x + m.x * f.k, f.y + m.y * f.k];
        if (x < 0 || y < 0 || x > f.w || y > f.h) continue;
        g.fillStyle = `rgba(${150 + 60 * m.deep},${190 + 40 * m.deep},255,${shown * (0.45 + 0.55 * m.deep)})`;
        g.fillRect(x, y, size, size);
    }
    g.globalCompositeOperation = "source-over";
}

/** A small lit ball, to be drawn many times. */
function ball(light: string, dark: string) {
    const { cv, g } = sheet(128);
    const shade = g.createRadialGradient(46, 42, 4, 64, 64, 63);
    [[0, "#fff"], [0.18, light], [0.75, dark], [1, "#05060a"]].forEach(([t, c]) => shade.addColorStop(Number(t), String(c)));
    g.fillStyle = shade;
    g.beginPath();
    g.arc(64, 64, 63, 0, 7);
    g.fill();
    return cv;
}
type Pack = ReturnType<typeof packNucleus>;
function drawNucleus(g: G, f: Frame, { pack, balls }: { pack: Pack; balls: [HTMLCanvasElement, HTMLCanvasElement] }, { view, seconds }: Seen) {
    const r = (NUCLEUS / 2) * f.k;
    const shown = nearing(view, 6e-12, 1.5e-12) * (1 - nearing(view, PROTON * 4.6, PROTON * 2.2));
    if (shown <= 0) return;
    g.globalAlpha = shown;
    if (r < 14) {
        // too small to be more than a light in the dark
        const glow = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 26 + r);
        glow.addColorStop(0, "rgba(255,214,150,0.95)");
        glow.addColorStop(0.12, "rgba(255,150,80,0.5)");
        glow.addColorStop(1, "rgba(255,120,60,0)");
        g.fillStyle = glow;
        g.fillRect(f.x - 60, f.y - 60, 120, 120);
    }
    const one = PROTON * 1.05 * f.k;
    pack.forEach((n, i) => {
        const [sx, sy] = [Math.sin(seconds * 9 + i * 2.4), Math.cos(seconds * 8 + i * 1.7)];
        const [x, y] = [f.x + n.x * r + sx * one * 0.05, f.y + n.y * r + sy * one * 0.05];
        if (x < -one || y < -one || x > f.w + one || y > f.h + one) return;
        g.drawImage(balls[n.proton ? 0 : 1], x - one / 2, y - one / 2, one, one);
    });
    g.globalAlpha = 1;
}

const QUARKS = [[255, 92, 92], [96, 220, 130], [110, 150, 255]];
/** Three quarks, and what holds them, never still. */
function drawProton(g: G, f: Frame, { view, seconds }: Seen) {
    const shown = nearing(view, PROTON * 4.6, PROTON * 1.9);
    if (shown <= 0) return;
    const r = (PROTON / 2) * f.k;
    g.globalAlpha = shown;
    g.fillStyle = "#040406";
    g.fillRect(0, 0, f.w, f.h);
    const body = g.createRadialGradient(f.x, f.y, r * 0.1, f.x, f.y, r * 1.15);
    [[0, "rgba(255,170,110,0.36)"], [0.7, "rgba(220,90,60,0.2)"], [1, "rgba(200,60,40,0)"]].forEach(([t, c]) => body.addColorStop(Number(t), String(c)));
    g.fillStyle = body;
    g.fillRect(f.x - r * 1.2, f.y - r * 1.2, r * 2.4, r * 2.4);
    g.globalCompositeOperation = "lighter";
    const at = QUARKS.map((_, i) => {
        const a = seconds * 1.3 + (i * Math.PI * 2) / 3 + 0.5 * Math.sin(seconds * 2.1 + i * 2);
        const far = r * (0.42 + 0.14 * Math.sin(seconds * 2.7 + i * 1.9));
        return [f.x + Math.cos(a) * far, f.y + Math.sin(a) * far];
    });
    // each held to a spot in the middle of the three
    const mid = [0, 1].map((k) => at.reduce((s, p) => s + p[k], 0) / 3);
    at.forEach(([x, y], i) => {
        for (let line = 0; line < 3; line++) {
            g.strokeStyle = `rgba(255,220,170,${0.5 - line * 0.13})`;
            g.lineWidth = 2 + line * 5;
            g.beginPath();
            for (let s = 0; s <= 30; s++) {
                const t = s / 30;
                const off = Math.sin(t * Math.PI) * Math.sin(t * 26 - seconds * 13 + i * 2 + line) * r * 0.045;
                const [dx, dy] = [x - mid[0], y - mid[1]];
                const long = Math.hypot(dx, dy) || 1;
                g[s ? "lineTo" : "moveTo"](mid[0] + dx * t - (dy / long) * off, mid[1] + dy * t + (dx / long) * off);
            }
            g.stroke();
        }
        const glow = g.createRadialGradient(x, y, 0, x, y, r * 0.24);
        const rgb = QUARKS[i].join(",");
        [[0, "rgba(255,255,255,1)"], [0.1, `rgba(${rgb},0.95)`], [0.4, `rgba(${rgb},0.25)`], [1, `rgba(${rgb},0)`]].forEach(([t, c]) => glow.addColorStop(Number(t), String(c)));
        g.fillStyle = glow;
        g.fillRect(x - r * 0.25, y - r * 0.25, r * 0.5, r * 0.5);
    });
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
}

export function makeScene(cv: HTMLCanvasElement) {
    const g = cv.getContext("2d", { alpha: false });
    if (!g) return null;
    let come = true;
    const photos = Object.fromEntries(Object.keys(PHOTOS).map((n) => [n, load(n, n !== "hair", () => (come = true))]));
    const lamps = makeLamps();
    const motes = Array.from({ length: MANY }, mote);
    const nucleus = { pack: packNucleus(Math.random), balls: [ball("#ff9a62", "#a2331c"), ball("#9fb4d6", "#38486b")] as [HTMLCanvasElement, HTMLCanvasElement] };
    return {
        /** Whether something new has come in since it was last drawn. */
        fresh: () => come,
        draw(seen: Seen) {
            come = false;
            const k = Math.min(window.devicePixelRatio || 1, 2);
            const [w, h] = [cv.clientWidth, cv.clientHeight];
            if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) Object.assign(cv, { width: Math.round(w * k), height: Math.round(h * k) });
            g.setTransform(k, 0, 0, k, 0, 0);
            g.imageSmoothingQuality = "high";
            const wide = w >= 1024;
            const f: Frame = { w, h, k: Math.min(w, h) / seen.view, x: w * (wide ? 0.64 : 0.5), y: h * (wide ? 0.5 : 0.36) };
            if (seen.view > PHOTOS.blood) lamps(g, f, seen);
            else {
                g.fillStyle = "#040406";
                g.fillRect(0, 0, w, h);
            }
            drawHair(g, f, photos.hair, seen);
            drawPhotos(g, f, photos, seen);
            const deep = nearing(seen.view, ATOM * 6, ATOM * 2.5);
            if (deep > 0) {
                g.fillStyle = `rgba(4,4,6,${deep})`;
                g.fillRect(0, 0, w, h);
            }
            drawHaze(g, f, motes, seen);
            drawNucleus(g, f, nucleus, seen);
            drawProton(g, f, seen);
            return f;
        },
    };
}
