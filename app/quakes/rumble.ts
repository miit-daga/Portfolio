import { gsap, isCalm } from "@/lib/motion";

// How a size feels: the page shaken, first by the quick small wave and then by the slow
// large one, and the sound of it. Only ever when someone asks.

/** How far it moves, in pixels, and for how long, in seconds. */
const pushOf = (mag: number) => Math.min(46, 0.35 * 10 ** (mag * 0.255));
const lastsOf = (mag: number) => 1.1 + mag * 0.75;

let shaking: gsap.core.Tween | null = null;
export function shakePage(el: HTMLElement, mag: number) {
    // (one at a time: two would fight over the page)
    shaking?.kill();
    if (isCalm()) return;
    const [far, long, clock] = [pushOf(mag), lastsOf(mag), { t: 0 }];
    // what's fixed to the window would be laid out against the whole page while it's moved, so it's held where it was
    const fixed = [...el.children].filter((c) => getComputedStyle(c).position === "fixed");
    const hold = () => void (fixed.length && gsap.set(fixed, { position: "absolute", top: window.scrollY - el.offsetTop, height: window.innerHeight, bottom: "auto" }));
    const letGo = () => void (fixed.length && gsap.set(fixed, { clearProps: "position,top,height,bottom" }));
    shaking = gsap.to(clock, {
        t: long, duration: long, ease: "none",
        onUpdate: () => {
            hold();
            const { t } = clock;
            const quick = Math.exp(-t * 1.6) * 0.22 * Math.sin(t * 74);
            const late = Math.max(0, t - long * 0.22);
            const slow = late * 5 * Math.exp(-late * (3.4 / long) * 1.9) * 0.5;
            gsap.set(el, { x: far * (quick + slow * Math.sin(t * 31 + Math.sin(t * 7))), y: far * 0.6 * (quick + slow * Math.sin(t * 27 + 1.3)), rotation: far * 0.012 * slow * Math.sin(t * 19) });
        },
        onComplete: () => {
            gsap.set(el, { clearProps: "transform" });
            letGo();
        },
        onInterrupt: letGo,
    });
}

// The noise of it is some hundreds of thousands of numbers, which to make at the press held
// the shaking back. It's the same at every size, only cut shorter, so it's made beforehand,
// a little at a time while nothing else wants doing.
const LONGEST = lastsOf(9.5);
const USUAL_RATE = 48_000;
const SOME = 4096;

/** Fills `all` from `from` to `to`, going on from `last`; returns where the noise got to. */
function rumbleInto(all: Float32Array, from: number, to: number, last: number, rate: number) {
    for (let i = from; i < to; i++) {
        last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
        // (it comes in shudders, not as a hiss)
        all[i] = last * 6 * (0.55 + 0.45 * Math.sin((i / rate) * 34 + 4 * Math.sin((i / rate) * 5)));
    }
    return last;
}

let ready: { rate: number; all: Float32Array } | null = null;
let making = false;
const whenIdle = (f: () => void) => (window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: 2000 }) : window.setTimeout(f, 30));

/** Makes the next press's noise ahead of it. */
export function readySound(rate = ctx?.sampleRate ?? USUAL_RATE) {
    if (making || ready?.rate === rate) return;
    making = true;
    const all = new Float32Array(Math.ceil(rate * LONGEST));
    let [at, last] = [0, 0];
    const some = () => {
        const to = Math.min(all.length, at + SOME);
        last = rumbleInto(all, at, to, last, rate);
        at = to;
        if (at < all.length) return void whenIdle(some);
        ready = { rate, all };
        making = false;
    };
    whenIdle(some);
}

let ctx: AudioContext | null = null;
/** From a press: browsers let nothing sound before one. */
export function soundOf(mag: number) {
    ctx ??= new AudioContext();
    const [now, long] = [ctx.currentTime, Math.max(0.1, lastsOf(mag))]; // (the smallest are below nothing)
    const n = Math.ceil(ctx.sampleRate * long);
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const all = buffer.getChannelData(0);
    // (not ready yet, or this machine sounds at another rate: made now)
    if (ready?.rate === ctx.sampleRate && ready.all.length >= n) {
        all.set(ready.all.subarray(0, n));
        ready = null; // fresh noise for the next one
    } else rumbleInto(all, 0, n, 0, ctx.sampleRate);
    readySound(ctx.sampleRate);
    const [from, dull, loud, limit] = [ctx.createBufferSource(), ctx.createBiquadFilter(), ctx.createGain(), ctx.createDynamicsCompressor()];
    from.buffer = buffer;
    dull.type = "lowpass";
    dull.frequency.value = 620 - mag * 45;
    const most = Math.max(0.001, Math.min(0.95, 0.05 + mag * 0.1));
    loud.gain.setValueAtTime(0.0001, now);
    loud.gain.exponentialRampToValueAtTime(most * 0.35, now + 0.06);
    loud.gain.exponentialRampToValueAtTime(most, now + long * 0.35);
    loud.gain.exponentialRampToValueAtTime(0.0001, now + long);
    from.connect(dull).connect(loud).connect(limit).connect(ctx.destination);
    from.start();
}
