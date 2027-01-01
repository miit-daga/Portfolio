import { THROUGH, below, CORE_KM, INNER_CORE_KM, inSea } from "@/lib/dig";

// What it might sound like down there: nobody has ever heard it. Under everything a deep
// rush, duller in rock and duller still in iron; over it some air, for small speakers that
// can't do the deep part; and the noises of each place, now and then, one side or the other.

type Noise = "drip" | "crack" | "bubble" | "ring";
type Place = {
    /** the deep part: the highest pitch let through, in Hz, and how loud */
    deep: [tone: number, loud: number];
    air: [pitch: number, loud: number];
    /** how much it comes and goes */
    swell: number;
    now?: [what: Noise, /** seconds between two, on average */ every: number];
};
const OPEN: Place = { deep: [520, 0.04], air: [820, 0.07], swell: 0.7 };
const SEA: Place = { deep: [320, 0.12], air: [560, 0.06], swell: 0.7, now: ["bubble", 0.7] };
const CAVES: Place = { deep: [210, 0.14], air: [560, 0.07], swell: 0.2, now: ["drip", 1.1] };
const ROCK: Place = { deep: [130, 0.28], air: [420, 0.17], swell: 0.35, now: ["crack", 0.45] };
const LIQUID: Place = { deep: [95, 0.42], air: [380, 0.22], swell: 0.8, now: ["bubble", 0.28] };
const IRON: Place = { deep: [62, 0.45], air: [190, 0.05], swell: 0.15, now: ["ring", 2.1] };

function placeAt(km: number, sea: boolean): Place {
    const down = below(km);
    if (sea && inSea(km)) return down < 0.001 ? OPEN : SEA;
    if (down < 0.05) return OPEN;
    if (down < 12) return CAVES;
    if (down < CORE_KM) return ROCK;
    return down < INNER_CORE_KM ? LIQUID : IRON;
}

/** Two seconds of noise that can go round and round: deep, or as bright as it comes. */
function noise(ctx: AudioContext, deep: boolean) {
    const n = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const all = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
        const any = Math.random() * 2 - 1;
        last = (last + 0.02 * any) / 1.02;
        all[i] = deep ? last * 3.5 : any * 0.6;
    }
    // (its end is blended into its beginning, or it would tick)
    const blend = Math.floor(ctx.sampleRate / 10);
    for (let i = 0; i < blend; i++) all[n - blend + i] = all[n - blend + i] * (1 - i / blend) + all[i] * (i / blend);
    return buffer;
}

/** One of the two rushes: noise through a filter, coming and going. */
function rush(ctx: AudioContext, to: AudioNode, slow: AudioNode, deep: boolean) {
    const [from, dull, loud, swell] = [ctx.createBufferSource(), ctx.createBiquadFilter(), ctx.createGain(), ctx.createGain()];
    from.buffer = noise(ctx, deep);
    from.loop = true;
    dull.type = deep ? "lowpass" : "bandpass";
    dull.Q.value = deep ? 1 : 0.8;
    loud.gain.value = 0;
    slow.connect(swell).connect(loud.gain);
    from.connect(dull).connect(loud).connect(to);
    from.start();
    return {
        buffer: from.buffer,
        set([tone, level]: [number, number], speed: number, swells: number) {
            const all = level * (0.7 + speed * 1.1);
            dull.frequency.setTargetAtTime(tone * (1 + speed * 1.6), ctx.currentTime, 0.15);
            loud.gain.setTargetAtTime(all, ctx.currentTime, 0.2);
            swell.gain.setTargetAtTime(all * swells * 0.5, ctx.currentTime, 0.4);
        },
    };
}

const some = (from: number, to: number) => from + Math.random() * (to - from);
/** A bar of iron struck rings at these, as many times its lowest note. */
const BAR = [1, 2.76, 5.4, 8.93];

/** The small noises. Everything they're made of ends by itself. */
function makeNoises(ctx: AudioContext, to: AudioNode, bright: AudioBuffer) {
    const side = () => {
        const p = ctx.createStereoPanner();
        p.pan.value = some(-0.7, 0.7);
        p.connect(to);
        return p;
    };
    const fade = (loud: number, start: number, lasts: number) => {
        const g = ctx.createGain();
        g.gain.setValueAtTime(loud, start);
        g.gain.exponentialRampToValueAtTime(0.0001, start + lasts);
        return g;
    };
    /** A tone that slides from one pitch to another, dying away. */
    const tone = (out: AudioNode, [from, end]: [number, number], loud: number, lasts: number, wait = 0) => {
        const o = ctx.createOscillator();
        const start = ctx.currentTime + wait;
        o.frequency.setValueAtTime(from, start);
        o.frequency.exponentialRampToValueAtTime(end, start + lasts * 0.6);
        o.connect(fade(loud, start, lasts)).connect(out);
        o.start(start);
        o.stop(start + lasts);
    };
    const drip = () => {
        const f = some(800, 1700);
        tone(side(), [f, f * 1.5], 0.2, 0.16);
    };
    const crack = () => {
        const out = side();
        const many = Math.ceil(some(0, 5));
        for (let i = 0; i < many; i++) {
            const [from, band, start] = [ctx.createBufferSource(), ctx.createBiquadFilter(), ctx.currentTime + i * some(0.03, 0.09)];
            from.buffer = bright;
            band.type = "bandpass";
            band.frequency.value = some(500, 2200);
            band.Q.value = 2.5;
            from.connect(band).connect(fade(some(0.5, 1.3), start, some(0.03, 0.14))).connect(out);
            from.start(start, some(0, 1.5), 0.2);
        }
    };
    const bubble = (high: boolean) => {
        const f = high ? some(420, 1000) : some(150, 480);
        tone(side(), [f, f * 1.8], some(0.06, 0.16), some(0.1, 0.26));
    };
    const ring = () => {
        const out = side();
        const f = [196, 220, 262, 330][Math.floor(Math.random() * 4)];
        BAR.forEach((k, i) => tone(out, [f * k, f * k], 0.11 / (i + 1), 3.4 / (i + 1)));
    };
    return { tone, drip, crack, bubble, ring };
}

export type Hum = ReturnType<typeof makeHum>;
/** Call it from a press: browsers let nothing sound before one. */
export function makeHum() {
    const ctx = new AudioContext();
    // everything goes out through this, which keeps it from ever being too loud
    const out = ctx.createDynamicsCompressor();
    out.connect(ctx.destination);
    const slow = ctx.createOscillator();
    slow.frequency.value = 0.13;
    slow.start();
    const [deep, air] = [rush(ctx, out, slow, true), rush(ctx, out, slow, false)];
    // (the walls send the small noises back)
    const [once, again] = [ctx.createDelay(1), ctx.createGain()];
    once.delayTime.value = 0.27;
    again.gain.value = 0.42;
    const near = ctx.createGain();
    near.connect(out);
    near.connect(once).connect(again).connect(once);
    again.connect(out);
    const noises = makeNoises(ctx, near, air.buffer);
    let next = 0;
    const now = (what: Noise, sea: boolean) => (what === "bubble" ? noises.bubble(sea) : noises[what]());
    return {
        /** `speed`: how many stops a second are going by */
        at(km: number, sea: boolean, speed: number) {
            const place = placeAt(km, sea);
            const fast = Math.min(1, speed * 0.7);
            deep.set(place.deep, fast, place.swell);
            air.set(place.air, fast, place.swell);
            if (!place.now || ctx.currentTime < next) return;
            now(place.now[0], place === SEA);
            next = ctx.currentTime + place.now[1] * some(0.3, 1.7);
        },
        thud: () => noises.tone(out, [95, 32], 0.9, 0.7),
        /** Something was found. */
        found: () => [523, 784, 1047].forEach((f, i) => noises.tone(near, [f, f], 0.16, 0.7, i * 0.09)),
        stop: () => void ctx.close(),
    };
}
