import { SECTIONS } from "@/constants/sections";

// A record of a visit (app/record): 64 steps, each where the visitor was then and how
// lively they were, and everything else, the tune, the grooves and the sleeve, worked out
// from those and when it began. All of it fits in a link, so nothing is kept anywhere.

export const STEPS = 64;
type Place = { id: string; name: string; hex: string };
// (their order is what old links mean by a number: add at the end only, up to 16)
export const PLACES: Place[] = [
    { id: "hero", name: "the launchpad", hex: "#5eead4" },
    ...SECTIONS.map((s) => ({ id: s.id, name: s.label.replace("Let's Connect", "Contact"), hex: s.hex })),
    { id: "/resume", name: "the resume", hex: "#f5e6c8" },
    { id: "/terminal", name: "the terminal", hex: "#22d3a5" },
    { id: "/arcade", name: "the arcade", hex: "#2dd4bf" },
    { id: "/isro", name: "India in space", hex: "#ff9933" },
    { id: "/lightspeed", name: "the slowest inbox", hex: "#fde68a" },
    { id: "/gravity", name: "two windows", hex: "#7db4ff" },
    { id: "/star", name: "the star", hex: "#fdba74" },
    { id: "else", name: "elsewhere", hex: "#a3a3a3" },
];
export type Step = { place: number; energy: number };
/** `at`: when the visit began (minutes since 1970); `long`: how long it went on (minutes). */
export type Visit = { steps: Step[]; at: number; long: number; name: string };

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Any number of samples, drawn in or out to 64 steps: in each, where most of it was, and how lively. */
export function toSteps(samples: Step[]): Step[] {
    return Array.from({ length: STEPS }, (_, i) => {
        const from = Math.floor((i * samples.length) / STEPS);
        const part = samples.slice(from, Math.max(from + 1, Math.floor(((i + 1) * samples.length) / STEPS)));
        const tally = new Map<number, number>();
        part.forEach((s) => tally.set(s.place, (tally.get(s.place) ?? 0) + 1));
        const place = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
        return { place, energy: Math.min(3, Math.round((part.reduce((n, s) => n + s.energy, 0) / Math.max(1, part.length)) * 1.15)) };
    });
}

const NAME = /^[A-Z][A-Z-]{1,15}-\d{1,3}$/;
export const encode = (v: Visit) => [v.steps.map((s) => B64[s.place * 4 + s.energy]).join(""), v.at.toString(36), v.long.toString(36), v.name].join(".");
export function decode(code: string): Visit | null {
    const [steps, at, long, name] = code.split(".");
    if (!steps || steps.length !== STEPS || !/^[\w-]+$/.test(steps) || !/^[0-9a-z]{1,7}$/.test(at ?? "") || !/^[0-9a-z]{1,3}$/.test(long ?? "") || !NAME.test(name ?? "")) return null;
    const read = [...steps].map((c) => ({ place: B64.indexOf(c) >> 2, energy: B64.indexOf(c) & 3 }));
    return read.every((s) => s.place < PLACES.length) ? { steps: read, at: parseInt(at, 36), long: parseInt(long, 36), name } : null;
}

// ---- chance, the same every time for the same visit --------------------------------

export function chance(text: string) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => {
        h = Math.imul(h ^ (h >>> 15), 2246822507);
        h = Math.imul(h ^ (h >>> 13), 3266489909);
        return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
}

/** Where the visit was spent, most first, as shares of it. */
export function mostly(v: Visit) {
    const n = new Map<number, number>();
    v.steps.forEach((s) => n.set(s.place, (n.get(s.place) ?? 0) + 1));
    return [...n].sort((a, b) => b[1] - a[1]).map(([place, count]) => ({ ...PLACES[place], share: count / STEPS }));
}

// ---- the tune ----------------------------------------------------------------------

export type Voice = "pad" | "keys" | "bass" | "bell";
export type Note = { t: number; midi: number; long: number; loud: number; voice: Voice };
export type Tune = { notes: Note[]; beat: number; length: number };

const DAY = [0, 2, 4, 6, 7, 9, 11]; // Lydian: bright, a little weightless
const NIGHT = [0, 2, 3, 5, 7, 9, 10]; // Dorian: dark, but not sad
const DEGREE = [0, 4, 5, 3, 1, 5, 2, 4]; // what each place turns the harmony to
const BAR = 8;

/** Down by octaves till it's no higher than `top`. */
const under = (midi: number, top: number) => midi - 12 * Math.max(0, Math.ceil((midi - top) / 12));

/** The tune of a visit: a bar to every eight steps, its chord from where they were, its notes from how lively. */
export function compose(v: Visit): Tune {
    const random = chance(encode(v));
    // (the hour in Kolkata, where the site lives, so a link sounds the same everywhere)
    const hour = new Date((v.at + 330) * 60_000).getUTCHours();
    const scale = hour >= 6 && hour < 18 ? DAY : NIGHT;
    const root = 45 + Math.floor(random() * 8);
    const pitch = (degree: number, octave: number) => root + 12 * (octave + Math.floor(degree / 7)) + scale[((degree % 7) + 7) % 7];
    const lively = v.steps.reduce((n, s) => n + s.energy, 0) / (STEPS * 3);
    const beat = 60 / (72 + 26 * lively);
    const step = beat / 2;
    const notes: Note[] = [];
    let at = 7; // where the melody is, in steps of the scale
    for (let bar = 0; bar < STEPS / BAR; bar++) {
        const part = v.steps.slice(bar * BAR, (bar + 1) * BAR);
        const chord = DEGREE[toSteps(part)[0].place % DEGREE.length];
        const t0 = bar * BAR * step;
        [0, 2, 4, 6].forEach((d, i) => notes.push({ t: t0, midi: pitch(chord + d, i === 0 ? 0 : 1), long: BAR * step * 1.08, loud: 0.2, voice: "pad" }));
        notes.push({ t: t0, midi: pitch(chord, -1), long: beat * 2.6, loud: 0.62, voice: "bass" });
        if (part.some((s) => s.energy > 1)) notes.push({ t: t0 + step * 5, midi: pitch(chord + 4, -1), long: beat * 1.4, loud: 0.45, voice: "bass" });
        part.forEach((s, i) => {
            const t = t0 + i * step;
            const was = v.steps[bar * BAR + i - 1]?.place;
            if (was !== undefined && was !== s.place) notes.push({ t, midi: under(pitch(chord + 4 + (s.place % 3) * 2, 3), 90), long: 2.4, loud: 0.26, voice: "bell" });
            if (s.energy === 0 && random() > 0.3) return;
            // on the beat a note of the chord, off it wherever it was wandering
            at += Math.round((random() - 0.5) * 5);
            at = Math.max(3, Math.min(14, at));
            const d = i % 2 ? at : chord + [0, 2, 4, 7, 9][Math.floor(random() * 5)];
            notes.push({ t, midi: pitch(d, 1), long: beat * (1.1 + random()), loud: 0.34 + 0.12 * s.energy, voice: "keys" });
            if (s.energy === 3) notes.push({ t: t + step / 2, midi: pitch(d + 2, 1), long: beat * 0.8, loud: 0.3, voice: "keys" });
        });
    }
    // home, at the end
    const end = STEPS * step;
    [0, 2, 4, 7].forEach((d, i) => notes.push({ t: end + i * 0.06, midi: pitch(d, 1), long: 4, loud: 0.34, voice: "keys" }));
    notes.push({ t: end, midi: pitch(0, -1), long: 4, loud: 0.6, voice: "bass" });
    return { notes: notes.sort((a, b) => a.t - b.t), beat, length: end + 4 };
}
