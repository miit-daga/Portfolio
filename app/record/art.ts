import { PLACES, STEPS, chance, encode, mostly, type Visit } from "@/lib/visit-record";

// How a visit's record looks (record.tsx), drawn from the visit itself: the vinyl's
// grooves, wider where they were livelier; its label; and the sleeve, one of three kinds
// of picture made of the same 64 steps, in the colours of where they were.

type G = CanvasRenderingContext2D;
type Fonts = { display: string; mono: string };
const TAU = Math.PI * 2;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const ink = (hex: string, a = 1) => `rgba(${rgb(hex).join()},${a})`;
/** A colour, darker (k under 1) or toward white (over). */
const shade = (hex: string, k: number) => `rgb(${rgb(hex).map((v) => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1))).join()})`;
const hexAt = (v: Visit, i: number) => PLACES[v.steps[Math.max(0, Math.min(STEPS - 1, i))].place].hex;

export const dateOf = (v: Visit) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(v.at * 60_000);
export const lengthOf = (v: Visit) => `${v.long} ${v.long === 1 ? "minute" : "minutes"}`;

// ---- the vinyl -----------------------------------------------------------------------

export const LABEL = 0.34; // the label's radius, as a share of the disc's
const GROOVES = [0.965, LABEL + 0.055];

export function drawDisc(g: G, size: number, v: Visit, f: Fonts) {
    const [c, r] = [size / 2, size / 2 - 1];
    const random = chance(`disc${encode(v)}`);
    g.save();
    g.translate(c, c);
    g.fillStyle = "#0b0b0d";
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    // the grooves, from the rim in: fine and even where it was quiet, coarse where it wasn't
    for (let q = GROOVES[0] * r; q > GROOVES[1] * r; q -= size / 760) {
        const at = ((GROOVES[0] * r - q) / ((GROOVES[0] - GROOVES[1]) * r)) * STEPS;
        const e = v.steps[Math.min(STEPS - 1, Math.floor(at))].energy;
        const k = 0.05 + e * 0.028 + random() * (0.03 + e * 0.035);
        g.strokeStyle = `rgba(255,255,255,${k.toFixed(3)})`;
        g.lineWidth = size / 1500;
        g.beginPath();
        g.arc(0, 0, q, 0, TAU);
        g.stroke();
    }
    // the gaps where they went from one place to another, as between songs
    v.steps.forEach((s, i) => {
        if (!i || s.place === v.steps[i - 1].place) return;
        g.strokeStyle = "rgba(0,0,0,0.75)";
        g.lineWidth = size / 330;
        g.beginPath();
        g.arc(0, 0, r * (GROOVES[0] - ((GROOVES[0] - GROOVES[1]) * i) / STEPS), 0, TAU);
        g.stroke();
    });
    drawLabel(g, r * LABEL, v, f);
    g.restore();
}

function drawLabel(g: G, r: number, v: Visit, f: Fonts) {
    const main = mostly(v);
    g.fillStyle = shade(main[0].hex, 0.92);
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    // round its edge, where the time went
    let a = -Math.PI / 2;
    for (const m of main) {
        g.strokeStyle = shade(m.hex, 0.45);
        g.lineWidth = r * 0.09;
        g.beginPath();
        g.arc(0, 0, r * 0.93, a, (a += m.share * TAU));
        g.stroke();
    }
    g.fillStyle = "#0c0c0f";
    g.textAlign = "center";
    g.font = `700 ${r * 0.185}px ${f.display}`;
    g.fillText(v.name, 0, -r * 0.4, r * 1.5);
    g.font = `500 ${r * 0.095}px ${f.mono}`;
    g.fillText("SIDE A", -r * 0.52, r * 0.04);
    g.fillText("33 RPM", r * 0.52, r * 0.04);
    g.font = `600 ${r * 0.105}px ${f.display}`;
    g.fillText(dateOf(v), 0, r * 0.42, r * 1.3);
    g.fillText(`${lengthOf(v)} aboard`, 0, r * 0.57, r * 1.2);
    g.font = `500 ${r * 0.08}px ${f.mono}`;
    g.fillText("miitdaga.in", 0, r * 0.74);
    g.fillStyle = "#050506";
    g.beginPath();
    g.arc(0, 0, r * 0.075, 0, TAU);
    g.fill();
}

// ---- the sleeve ----------------------------------------------------------------------

/** Rays from a dark sun, one to a step. */
function sunburst(g: G, s: number, v: Visit, random: () => number) {
    const [cx, cy, inner] = [s * 0.5, s * 0.555, s * 0.145];
    v.steps.forEach((st, i) => {
        const [a, w] = [(i / STEPS) * TAU - Math.PI / 2, (TAU / STEPS) * 0.62];
        const out = inner + s * (0.034 + st.energy * 0.054 + random() * 0.03);
        const hex = PLACES[st.place].hex;
        const f = g.createRadialGradient(cx, cy, inner, cx, cy, out);
        f.addColorStop(0, shade(hex, 1.35));
        f.addColorStop(1, shade(hex, 0.72));
        g.fillStyle = f;
        g.beginPath();
        g.arc(cx, cy, out, a, a + w);
        g.arc(cx, cy, inner, a + w, a, true);
        g.fill();
    });
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, inner * 0.94);
    glow.addColorStop(0, "#08080b");
    glow.addColorStop(0.8, "#0b0b10");
    glow.addColorStop(1, shade(mostly(v)[0].hex, 0.35));
    g.fillStyle = glow;
    g.beginPath();
    g.arc(cx, cy, inner * 0.93, 0, TAU);
    g.fill();
}

/** Hills, one behind another, each a part of the visit, under a moon. */
function hills(g: G, s: number, v: Visit, random: () => number) {
    const moon = shade(mostly(v)[0].hex, 1.45);
    g.fillStyle = moon;
    g.shadowColor = moon;
    g.shadowBlur = s * 0.09;
    g.beginPath();
    g.arc(s * (0.34 + random() * 0.34), s * 0.36, s * 0.105, 0, TAU);
    g.fill();
    g.shadowBlur = 0;
    const rows = 7;
    for (let r = 0; r < rows; r++) {
        const base = s * (0.47 + r * 0.078);
        const phase = random() * TAU;
        const from = Math.floor((r * (STEPS - 18)) / (rows - 1));
        g.fillStyle = shade(hexAt(v, from + 6), 0.86 - (r / rows) * 0.72);
        g.beginPath();
        g.moveTo(0, s);
        for (let x = 0; x <= 120; x++) {
            const u = x / 120;
            const i = from + u * 17;
            const [a, b, k] = [v.steps[Math.floor(i)].energy, v.steps[Math.min(STEPS - 1, Math.floor(i) + 1)].energy, i % 1];
            const lift = (a + (b - a) * k * k * (3 - 2 * k)) * 0.026 + 0.018 * Math.sin(u * 7 + phase) + 0.007 * Math.sin(u * 23 + phase * 3);
            g.lineTo(u * s, base - lift * s);
        }
        g.lineTo(s, s);
        g.fill();
    }
}

/** Orbits: a ring to every four steps, and on it, a world where they were liveliest. */
function orbits(g: G, s: number, v: Visit, random: () => number) {
    const [cx, cy] = [s * 0.5, s * 0.55];
    for (let k = 15; k >= 0; k--) {
        const part = v.steps.slice(k * 4, k * 4 + 4);
        const loud = part.reduce((n, p) => n + p.energy, 0) / 12;
        const hex = PLACES[part[0].place].hex;
        const r = s * (0.07 + k * 0.0235);
        g.strokeStyle = ink(hex, 0.35 + loud * 0.5);
        g.lineWidth = s * (0.0016 + loud * 0.0062);
        g.beginPath();
        g.ellipse(cx, cy, r, r * 0.86, -0.35, 0, TAU);
        g.stroke();
        if (loud < 0.28) continue;
        const a = random() * TAU;
        const [ex, ey] = [Math.cos(a) * r, Math.sin(a) * r * 0.86];
        const [x, y] = [cx + ex * Math.cos(-0.35) - ey * Math.sin(-0.35), cy + ex * Math.sin(-0.35) + ey * Math.cos(-0.35)];
        const q = s * (0.007 + loud * 0.021);
        const f = g.createRadialGradient(x - q * 0.35, y - q * 0.4, q * 0.1, x, y, q);
        f.addColorStop(0, shade(hex, 1.6));
        f.addColorStop(0.6, shade(hex, 0.9));
        f.addColorStop(1, shade(hex, 0.25));
        g.fillStyle = f;
        g.beginPath();
        g.arc(x, y, q, 0, TAU);
        g.fill();
    }
    const sun = g.createRadialGradient(cx, cy, 0, cx, cy, s * 0.05);
    sun.addColorStop(0, "#fff");
    sun.addColorStop(0.35, shade(mostly(v)[0].hex, 1.5));
    sun.addColorStop(1, ink(mostly(v)[0].hex, 0));
    g.fillStyle = sun;
    g.fillRect(cx - s * 0.05, cy - s * 0.05, s * 0.1, s * 0.1);
}
const PICTURES = [sunburst, hills, orbits];

/** Paper: a fine grain, wear along the edges, and the ring the record has pressed into it. */
function paper(g: G, s: number, random: () => number) {
    for (let i = 0; i < 5200; i++) {
        g.fillStyle = `rgba(${random() > 0.5 ? "255,255,255" : "0,0,0"},${(random() * 0.06).toFixed(3)})`;
        g.fillRect(random() * s, random() * s, s / 520, s / 520);
    }
    g.strokeStyle = "rgba(255,255,255,0.045)";
    g.lineWidth = s * 0.006;
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.468, 0, TAU);
    g.stroke();
    const edge = g.createLinearGradient(0, 0, s * 0.03, 0);
    edge.addColorStop(0, "rgba(255,255,255,0.16)");
    edge.addColorStop(0.3, "rgba(0,0,0,0.22)");
    edge.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = edge;
    g.fillRect(0, 0, s * 0.03, s);
}

export function drawSleeve(g: G, s: number, v: Visit, f: Fonts) {
    const random = chance(`sleeve${encode(v)}`);
    const main = mostly(v);
    const [first, second] = [main[0].hex, (main[1] ?? main[0]).hex];
    const night = g.createLinearGradient(0, 0, s * 0.4, s);
    night.addColorStop(0, shade(first, 0.16));
    night.addColorStop(0.6, shade(second, 0.1));
    night.addColorStop(1, "#08080a");
    g.fillStyle = night;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 130; i++) {
        g.fillStyle = `rgba(255,255,255,${(random() * 0.6).toFixed(2)})`;
        const q = s * (0.0008 + random() ** 6 * 0.0032);
        g.fillRect(random() * s, random() * s * 0.8, q, q);
    }
    PICTURES[Math.floor(random() * PICTURES.length)](g, s, v, random);
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    g.shadowColor = "rgba(0,0,0,0.6)";
    g.shadowBlur = s * 0.02;
    g.fillStyle = "#fff";
    g.font = `700 ${s * 0.082}px ${f.display}`;
    g.fillText(v.name, s * 0.055, s * 0.115, s * 0.89);
    g.font = `500 ${s * 0.03}px ${f.display}`;
    g.fillStyle = "rgba(255,255,255,0.86)";
    g.fillText(`${lengthOf(v)}, mostly ${main[0].name}`, s * 0.057, s * 0.162, s * 0.88);
    g.fillText(dateOf(v), s * 0.055, s * 0.95);
    g.textAlign = "right";
    g.fillText("miitdaga.in", s * 0.945, s * 0.95);
    g.shadowBlur = 0;
    paper(g, s, random);
}

export const fontsOf = (el: Element): Fonts => {
    const css = getComputedStyle(el);
    const of = (name: string, other: string) => css.getPropertyValue(name).trim() || other;
    return { display: of("--font-display", "system-ui"), mono: of("--font-mono", "ui-monospace") };
};
