import type { Note, Tune } from "@/lib/visit-record";

// Plays a record's tune (lib/visit-record.ts): an electric piano, a soft pad, a bass and a
// small bell, made here, no samples; in a room, with a little of the vinyl's own crackle.

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function room(ctx: AudioContext) {
    const [seconds, rate] = [2.6, ctx.sampleRate];
    const b = ctx.createBuffer(2, seconds * rate, rate);
    for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        let low = 0;
        for (let i = 0; i < d.length; i++) {
            const t = i / d.length;
            low += (Math.random() * 2 - 1 - low) * (0.55 - 0.45 * t); // (its high notes die first)
            d[i] = low * (1 - t) ** 2.6;
        }
    }
    const n = ctx.createConvolver();
    n.buffer = b;
    return n;
}

/** A turn of the vinyl's surface: hush, and a tick here and there. */
function crackle(ctx: AudioContext) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 5.4, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.012;
    for (let k = 0; k < 46; k++) {
        const [at, loud] = [Math.floor(Math.random() * (d.length - 200)), 0.08 + Math.random() ** 4 * 0.7];
        for (let i = 0; i < 90; i++) d[at + i] += (Math.random() * 2 - 1) * loud * Math.exp(-i / 9);
    }
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.loop = true;
    return s;
}

type Bench = { ctx: AudioContext; dry: AudioNode; wet: AudioNode };

function envelope({ ctx }: Bench, t: number, loud: number, attack: number, long: number) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + long);
    return g;
}

/** One tone shaking another: struck, bright, and mellowing as it rings. */
function struck(b: Bench, n: Note, t: number, { ratio, bright, wet }: { ratio: number; bright: number; wet: number }) {
    const f = hz(n.midi);
    const [tone, shake] = [b.ctx.createOscillator(), b.ctx.createOscillator()];
    tone.frequency.value = f;
    shake.frequency.value = f * ratio;
    const depth = b.ctx.createGain();
    depth.gain.setValueAtTime(f * bright * n.loud, t);
    depth.gain.exponentialRampToValueAtTime(f * 0.02, t + 0.7);
    const out = envelope(b, t, n.loud * 0.32, 0.006, n.long * 1.5);
    const pan = b.ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.5, Math.min(0.5, (n.midi - 66) / 40));
    shake.connect(depth).connect(tone.frequency);
    tone.connect(out).connect(pan);
    pan.connect(b.dry);
    const send = b.ctx.createGain();
    send.gain.value = wet;
    pan.connect(send).connect(b.wet);
    for (const o of [tone, shake]) {
        o.start(t);
        o.stop(t + n.long * 1.5 + 0.1);
    }
}

function drawnOut(b: Bench, n: Note, t: number) {
    const soft = b.ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.setValueAtTime(420, t);
    soft.frequency.linearRampToValueAtTime(1100, t + n.long * 0.45);
    soft.frequency.linearRampToValueAtTime(420, t + n.long);
    const g = b.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(n.loud * 0.17, t + n.long * 0.35);
    g.gain.linearRampToValueAtTime(0, t + n.long);
    for (const off of [-6, 5]) {
        const o = b.ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = hz(n.midi);
        o.detune.value = off;
        o.connect(soft);
        o.start(t);
        o.stop(t + n.long + 0.05);
    }
    soft.connect(g);
    g.connect(b.dry);
    g.connect(b.wet);
}

function low(b: Bench, n: Note, t: number) {
    const o = b.ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = hz(n.midi);
    const f = b.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 340;
    o.connect(f).connect(envelope(b, t, n.loud * 0.5, 0.02, n.long)).connect(b.dry);
    o.start(t);
    o.stop(t + n.long + 0.1);
}

const VOICES = {
    keys: (b: Bench, n: Note, t: number) => struck(b, n, t, { ratio: 1, bright: 2.4, wet: 0.3 }),
    bell: (b: Bench, n: Note, t: number) => struck(b, n, t, { ratio: 3.5, bright: 1.5, wet: 0.8 }),
    pad: drawnOut,
    bass: low,
};

const LEAD_IN = 0.9; // the needle, before the first note

/** Starts it. `at()` is how far through it is, 0 to 1; `stop()` lifts the needle. */
export function play(tune: Tune, onEnd: () => void) {
    const ctx = new AudioContext();
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -16;
    press.ratio.value = 3;
    const all = ctx.createGain();
    all.gain.value = 0.95;
    const wet = room(ctx);
    const back = ctx.createGain();
    back.gain.value = 0.5;
    wet.connect(back).connect(press);
    const dry = ctx.createGain();
    dry.connect(press);
    press.connect(all).connect(ctx.destination);
    const vinyl = crackle(ctx);
    const hush = ctx.createGain();
    hush.gain.value = 0.16;
    vinyl.connect(hush).connect(all);
    vinyl.start();
    const t0 = ctx.currentTime + LEAD_IN;
    tune.notes.forEach((n) => VOICES[n.voice]({ ctx, dry, wet }, n, t0 + n.t));
    const whole = LEAD_IN + tune.length;
    let done = false;
    const stop = () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        all.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
        window.setTimeout(() => void ctx.close(), 500);
    };
    const timer = window.setTimeout(() => {
        stop();
        onEnd();
    }, whole * 1000);
    return { stop, at: () => Math.min(1, ctx.currentTime / whole) };
}
