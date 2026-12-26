import { THROUGH, below } from "@/lib/dig";

// What it might sound like down there: nobody has ever heard it. Noise, made duller by
// rock and duller still by iron, and louder the faster it goes by.

type Sound = { tone: number; loud: number; swell: number };
/** How dull it is (the highest pitch let through, in Hz), how loud, and how much it swells. */
function soundAt(km: number, sea: boolean): Sound {
    const down = below(km);
    if (km >= THROUGH - 0.001) return { tone: 700, loud: 0.05, swell: 0.7 };
    if (sea && km > THROUGH / 2 && down < 3.7) return { tone: 320, loud: 0.12, swell: 0.6 };
    if (down < 0.05) return { tone: 520, loud: 0.05, swell: 0.4 };
    if (down < 40) return { tone: 210, loud: 0.16, swell: 0.1 };
    if (down < 2891) return { tone: 130, loud: 0.3, swell: 0.25 };
    return down < 5150 ? { tone: 95, loud: 0.5, swell: 0.8 } : { tone: 62, loud: 0.6, swell: 0.15 };
}

/** Two seconds of deep noise, that can go round and round. */
function noise(ctx: AudioContext) {
    const n = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const all = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        all[i] = last * 3.5;
    }
    // (its end is blended into its beginning, or it would tick)
    const blend = Math.floor(ctx.sampleRate / 10);
    for (let i = 0; i < blend; i++) all[n - blend + i] = all[n - blend + i] * (1 - i / blend) + all[i] * (i / blend);
    return buffer;
}

export type Hum = ReturnType<typeof makeHum>;
/** Call it from a press: browsers let nothing sound before one. */
export function makeHum() {
    const ctx = new AudioContext();
    const [from, dull, loud, swell, slow] = [ctx.createBufferSource(), ctx.createBiquadFilter(), ctx.createGain(), ctx.createGain(), ctx.createOscillator()];
    from.buffer = noise(ctx);
    from.loop = true;
    dull.type = "lowpass";
    loud.gain.value = 0;
    slow.frequency.value = 0.13;
    slow.connect(swell).connect(loud.gain);
    from.connect(dull).connect(loud).connect(ctx.destination);
    from.start();
    slow.start();
    return {
        /** `speed`: how many stops a second are going by */
        at(km: number, sea: boolean, speed: number) {
            const s = soundAt(km, sea);
            const rush = Math.min(1, speed * 0.7);
            const all = s.loud * (0.7 + rush * 1.1);
            dull.frequency.setTargetAtTime(s.tone * (1 + rush * 1.6), ctx.currentTime, 0.15);
            loud.gain.setTargetAtTime(all, ctx.currentTime, 0.2);
            swell.gain.setTargetAtTime(all * s.swell * 0.5, ctx.currentTime, 0.4);
        },
        thud() {
            const [o, g] = [ctx.createOscillator(), ctx.createGain()];
            o.frequency.setValueAtTime(95, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(32, ctx.currentTime + 0.35);
            g.gain.setValueAtTime(0.9, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
            o.connect(g).connect(ctx.destination);
            o.start();
            o.stop(ctx.currentTime + 0.75);
        },
        stop: () => void ctx.close(),
    };
}
