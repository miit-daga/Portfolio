// An eclipse as it's shown (app/eclipse), apart from the working out of it (lib/eclipse.ts).

export type Spot = { lat: number; lon: number };
/** Which goes dark: the Sun, behind the Moon; or the Moon, in the Earth's shadow. */
export type Of = "sun" | "moon";
/**
 * At a moment: where what covers it is from its middle, in its own half-widths, and how big that is next to it (the Moon before the Sun, or
 * the Earth's shadow over the Moon, `p` with its soft edge); and where in the sky it all is, in degrees.
 */
export type Frame = { t: number; x: number; y: number; m: number; p?: number; /** how far the Moon's north is turned from straight up, in radians */ tilt?: number; alt: number; az: number };
export type Eclipse = { of: Of; kind: "part" | "ring" | "total"; peak: number; covered: number; /** while it's total, or a ring */ whole: { from: number; to: number } | null; frames: Frame[] };

/** How much of it is covered, 0 to 1. */
export function coveredAt({ x, y, m }: Pick<Frame, "x" | "y" | "m">) {
    const d = Math.hypot(x, y);
    if (d >= 1 + m) return 0;
    if (d <= Math.abs(m - 1)) return Math.min(1, m * m);
    const a = Math.acos((d * d + 1 - m * m) / (2 * d));
    const b = Math.acos((d * d + m * m - 1) / (2 * d * m));
    return (a - Math.sin(a) * Math.cos(a) + m * m * (b - Math.sin(b) * Math.cos(b))) / Math.PI;
}

const OVERHEAD = 65; // degrees up
/** The moment so far through it, 0 to 1. */
export function momentOf({ frames }: Eclipse, share: number): Frame {
    const at = Math.max(0, Math.min(1, share)) * (frames.length - 1);
    const i = Math.min(frames.length - 2, Math.floor(at));
    const [a, b, k] = [frames[i], frames[i + 1], at - i];
    const mix = (n: keyof Frame) => (a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * k;
    // (as it goes overhead the picture turns quickly: what it has turned past, it mustn't cut across)
    const [x, y, far] = [mix("x"), mix("y"), Math.hypot(a.x, a.y) * (1 - k) + Math.hypot(b.x, b.y) * k];
    const keep = mix("alt") > OVERHEAD && far > 0.4 ? far / Math.max(Math.hypot(x, y), 1e-6) : 1;
    const turn = ((((b.tilt ?? 0) - (a.tilt ?? 0) + 3 * Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    return { t: mix("t"), x: x * keep, y: y * keep, m: mix("m"), p: mix("p"), tilt: (a.tilt ?? 0) + turn * k, alt: mix("alt"), az: Math.abs(b.az - a.az) > 180 ? a.az : mix("az") };
}
export const shareOf = ({ frames }: Eclipse, t: number) => (t - frames[0].t) / (frames[frames.length - 1].t - frames[0].t);

const WINDS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
/** Where to look: a fist held out at arm's length is about ten degrees. */
export function whereToLook({ alt, az }: Pick<Frame, "alt" | "az">) {
    const way = WINDS[Math.round(az / 45) % 8];
    if (alt > 75) return "almost straight up";
    if (alt < 4) return `right on the horizon, in the ${way}`;
    const fists = Math.max(1, Math.round(alt / 10));
    return `${fists === 1 ? "a fist" : `${["", "", "two", "three", "four", "five", "six", "seven", "eight"][fists]} fists`} above the horizon, in the ${way}`;
}
export function sayCovered(share: number) {
    if (share >= 0.9999) return "all of it";
    const n = share * 100;
    return n < 1 ? "less than 1%" : `${n > 99 ? (Math.floor(n * 10) / 10).toFixed(1) : Math.round(n)}%`;
}
/** `otherDay`: it falls on a later date than today, where it's seen from. */
export function sayWait(ms: number, otherDay = false) {
    const days = Math.floor(ms / 86_400_000);
    if (days < 1) return otherDay && ms > 0 ? "tomorrow" : "today";
    if (days < 60) return `in ${days} ${days === 1 ? "day" : "days"}`;
    const months = Math.round(days / 30.44);
    if (months < 24) return `in ${months} months`;
    return `in ${Math.round(days / 365.25)} years`;
}
