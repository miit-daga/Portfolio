// The terminal desk's sounds (desk.tsx), synthesised with the Web Audio API.
// Browsers allow sound only after the visitor has clicked or typed, on the
// desk or in the terminal inside it; before that, these stay silent.

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const made = !ctx;
    ctx ??= new AC();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    // (one made just now counts as not running yet: a sound that is the first
    // thing ever asked of it stays silent, as it did when it was made at load)
    return !made && ctx.state === "running" ? ctx : null;
}

/** At the first press: make the audio, so it is running by the time a
 * sound is asked for. Making it takes a tenth of a second on a slow computer,
 * which is why the page doesn't while it loads */
export function wakeAudio() {
    audio();
}

// For a sound asked for before audio is running (a command typed in the
// display, before any click on the desk itself): wait for it, then play
function whenAudio(play: (a: AudioContext) => void) {
    const a = audio();
    if (a) return play(a);
    if (!ctx) return;
    ctx.resume()
        .then(() => ctx && ctx.state === "running" && play(ctx))
        .catch(() => {});
}

/** A gain that swells from nothing at `from` to `level` by `peak`, and has faded out by `end`. */
function swell(a: AudioContext, from: number, peak: number, level: number, end: number) {
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, from);
    g.gain.exponentialRampToValueAtTime(level, peak);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    return g;
}

function tone(a: AudioContext, f: number, t: number, dur: number, level: number, type: OscillatorType = "sine") {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.connect(swell(a, t, t + 0.01, level, t + dur)).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
}

function noise(a: AudioContext, seconds: number) {
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * seconds), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    src.buffer = buf;
    return src;
}

/** A stick seated in its port: a click and a soft rising pair. */
export function playUsbIn() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.02;
    tone(a, 2400, t, 0.03, 0.08, "square");
    tone(a, 660, t + 0.06, 0.16, 0.08);
    tone(a, 990, t + 0.16, 0.22, 0.07);
}

/** Pulled out: the pair, falling. */
export function playUsbOut() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.02;
    tone(a, 990, t, 0.14, 0.07);
    tone(a, 660, t + 0.1, 0.2, 0.07);
}

/** AirDrop: a whoosh, then the receiving phone's bloop. */
export function playAirDrop() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.02;
    const n = noise(a, 0.6);
    const bp = a.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.exponentialRampToValueAtTime(3200, t + 0.45);
    n.connect(bp).connect(swell(a, t, t + 0.2, 0.09, t + 0.55)).connect(a.destination);
    n.start(t);
    n.stop(t + 0.6);
    // the bloop: a sine that swoops up
    const o = a.createOscillator();
    o.frequency.setValueAtTime(520, t + 0.62);
    o.frequency.exponentialRampToValueAtTime(1180, t + 0.72);
    o.connect(swell(a, t + 0.62, t + 0.64, 0.12, t + 0.9)).connect(a.destination);
    o.start(t + 0.62);
    o.stop(t + 0.95);
}

/** A notification on the phone: a glassy two-note ping. */
export function playNotify() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.02;
    tone(a, 1318, t, 0.25, 0.05);
    tone(a, 1760, t + 0.08, 0.35, 0.04);
}

/** The tower's power button: a firm click. */
export function playPowerButton() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.01;
    tone(a, 3000, t, 0.02, 0.07, "square");
    tone(a, 180, t, 0.08, 0.1);
}

// ---- The fans ------------------------------------------------------------

let fan: { src: AudioBufferSourceNode; gain: GainNode; lp: BiquadFilterNode } | null = null;

/** Fan hum, 0 (off) to 1 (flat out). Quiet enough to be felt more than heard. */
export function setFan(level: number) {
    // (nothing made yet: silence needs no audio, and before a click or key it couldn't play)
    const pressed = typeof navigator === "undefined" ? undefined : (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
    if (!ctx && (level === 0 || pressed === false)) return;
    // (the click that brings the fans in is only just starting the audio)
    whenAudio((a) => {
        if (!fan) {
            const src = noise(a, 2);
            src.loop = true;
            const lp = a.createBiquadFilter();
            lp.type = "lowpass";
            lp.frequency.value = 300;
            const gain = a.createGain();
            gain.gain.value = 0;
            src.connect(lp).connect(gain).connect(a.destination);
            src.start();
            fan = { src, gain, lp };
        }
        const t = a.currentTime;
        fan.gain.gain.cancelScheduledValues(t);
        fan.gain.gain.setTargetAtTime(level * 0.03, t, 0.6);
        fan.lp.frequency.setTargetAtTime(220 + level * 700, t, 0.6);
    });
}

// ---- The desk's small things ---------------------------------------------

/** The rubber duck: a squeaky toy's two-part squeeze. */
export function playQuack() {
    whenAudio((a) => {
        const t = a.currentTime + 0.01;
        [0, 0.13].forEach((d, i) => {
            const o = a.createOscillator();
            o.type = "sawtooth";
            o.frequency.setValueAtTime(i ? 620 : 700, t + d);
            o.frequency.exponentialRampToValueAtTime(i ? 380 : 460, t + d + 0.11);
            const bp = a.createBiquadFilter();
            bp.type = "bandpass";
            bp.frequency.value = 1300;
            bp.Q.value = 3;
            o.connect(bp).connect(swell(a, t + d, t + d + 0.015, 0.16, t + d + 0.12)).connect(a.destination);
            o.start(t + d);
            o.stop(t + d + 0.14);
        });
    });
}

function whoosh(a: AudioContext, t: number, dur: number, from: number, to: number, level: number, q = 1.5) {
    const n = noise(a, dur);
    const bp = a.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = q;
    bp.frequency.setValueAtTime(from, t);
    bp.frequency.exponentialRampToValueAtTime(to, t + dur);
    n.connect(bp).connect(swell(a, t, t + dur * 0.3, level, t + dur)).connect(a.destination);
    n.start(t);
    n.stop(t + dur);
}

/** A sip of chai: a short slurp, then a gulp. */
export function playSip() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.01;
    whoosh(a, t, 0.28, 900, 2600, 0.06, 4);
    tone(a, 150, t + 0.34, 0.1, 0.09);
}

/** Pouring: a trickle that runs for a moment. */
export function playPour() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.01;
    whoosh(a, t, 0.9, 2400, 1400, 0.05, 2.5);
}

/** The drawer, sliding open or shut on its runners. */
export function playDrawer(open: boolean) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.01;
    whoosh(a, t, 0.32, open ? 300 : 500, open ? 500 : 280, 0.06, 1);
    tone(a, open ? 120 : 90, t + 0.3, 0.08, 0.08);
}

/** The webcam's shutter: a crisp two-part click, as a camera's mirror flips and returns. */
export function playShutter() {
    whenAudio((a) => {
        const t = a.currentTime + 0.01;
        const click = (at: number, level: number, from: number) => {
            const n = noise(a, 0.05);
            const hp = a.createBiquadFilter();
            hp.type = "highpass";
            hp.frequency.value = from;
            const g = a.createGain();
            g.gain.setValueAtTime(level, at);
            g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
            n.connect(hp).connect(g).connect(a.destination);
            n.start(at);
            n.stop(at + 0.05);
            tone(a, 160, at, 0.05, level * 0.5);
        };
        click(t, 0.4, 1800);
        click(t + 0.11, 0.28, 2600);
    });
}

/** The selfie's countdown: a beep for each number. */
export function playCountBeep() {
    whenAudio((a) => {
        tone(a, 880, a.currentTime + 0.01, 0.12, 0.09);
    });
}

/** A fragment picked up: a sparkle. */
export function playSparkle() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.01;
    [880, 1320, 1760].forEach((f, i) => tone(a, f, t + i * 0.07, 0.2, 0.06));
}

// ---- Music on the phone ----------------------------------------------------
// A slow space ambient, made up as it plays: a drone that breathes, and bell
// notes from a pentatonic scale through a long echo

let music: { stop: () => void } | null = null;

export function musicPlaying() {
    return !!music;
}

export function playMusic(): boolean {
    const a = audio();
    if (!a || music) return !!music;
    const out = a.createGain();
    out.gain.setValueAtTime(0.0001, a.currentTime);
    out.gain.exponentialRampToValueAtTime(0.5, a.currentTime + 2);
    out.connect(a.destination);
    // the echo
    const delay = a.createDelay(2);
    delay.delayTime.value = 0.55;
    const fb = a.createGain();
    fb.gain.value = 0.45;
    const wet = a.createGain();
    wet.gain.value = 0.35;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(out);
    // the drone, its filter opening and closing slowly
    const lp = a.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 500;
    const lfo = a.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = a.createGain();
    lfoGain.gain.value = 300;
    lfo.connect(lfoGain).connect(lp.frequency);
    const droneGain = a.createGain();
    droneGain.gain.value = 0.05;
    lp.connect(droneGain).connect(out);
    const drones = [110, 110.6, 164.8].map((f) => {
        const o = a.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = f;
        o.connect(lp);
        o.start();
        return o;
    });
    lfo.start();
    // the bells
    const SCALE = [440, 493.9, 554.4, 659.3, 740, 880, 987.8, 1108.7];
    const bell = () => {
        const t = a.currentTime + 0.05;
        const f = SCALE[Math.floor(Math.random() * SCALE.length)];
        const o = a.createOscillator();
        o.frequency.value = f;
        const g = swell(a, t, t + 0.02, 0.05, t + 2.4);
        o.connect(g);
        g.connect(out);
        g.connect(delay);
        o.start(t);
        o.stop(t + 2.5);
    };
    let timer = 0;
    const next = () => {
        bell();
        if (Math.random() < 0.35) window.setTimeout(bell, 260);
        timer = window.setTimeout(next, 900 + Math.random() * 1800);
    };
    next();
    music = {
        stop: () => {
            window.clearTimeout(timer);
            const t = a.currentTime;
            out.gain.cancelScheduledValues(t);
            out.gain.setValueAtTime(out.gain.value, t);
            out.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
            window.setTimeout(() => {
                drones.forEach((o) => o.stop());
                lfo.stop();
                out.disconnect();
            }, 1300);
        },
    };
    return true;
}

export function stopMusic() {
    music?.stop();
    music = null;
}

/** The voice memo AirDropped from the phone: a four-second hummed tune, synthesised here, no one's recording. */
export function playHum() {
    const a = audio();
    if (!a) return;
    const t0 = a.currentTime + 0.05;
    // hmm hmm hmmm, hm hmmm: a soft, breathy tune
    const tune: [number, number, number][] = [
        [220, 0, 0.35],
        [247, 0.45, 0.35],
        [262, 0.9, 0.7],
        [247, 1.75, 0.25],
        [220, 2.1, 1.1],
    ];
    for (const [f, at, dur] of tune) {
        const o = a.createOscillator();
        o.type = "triangle";
        o.frequency.setValueAtTime(f * 0.98, t0 + at);
        o.frequency.linearRampToValueAtTime(f, t0 + at + 0.08);
        const vib = a.createOscillator();
        vib.frequency.value = 5;
        const vibGain = a.createGain();
        vibGain.gain.value = 2.5;
        vib.connect(vibGain).connect(o.frequency);
        const lp = a.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 900;
        const g = a.createGain();
        g.gain.setValueAtTime(0.0001, t0 + at);
        g.gain.exponentialRampToValueAtTime(0.09, t0 + at + 0.06);
        g.gain.setValueAtTime(0.09, t0 + at + dur * 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
        o.connect(lp).connect(g).connect(a.destination);
        o.start(t0 + at);
        vib.start(t0 + at);
        o.stop(t0 + at + dur + 0.05);
        vib.stop(t0 + at + dur + 0.05);
    }
}

/** A cup being filled: a stream of chai, bubbling, its note rising as the cup
 * fills, and a last drip. About two seconds. */
export function playRefill() {
    whenAudio((a) => {
        const t = a.currentTime + 0.05;
        const dur = 2.1;
        // the stream: noise through a narrow band that climbs as the cup fills,
        // wobbling as a pour does
        const n = noise(a, dur + 0.2);
        const bp = a.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = 5;
        for (let i = 0; i <= 50; i++) {
            const at = t + (dur * i) / 50;
            const base = 520 + 900 * (i / 50);
            bp.frequency.setValueAtTime(base * (0.85 + Math.random() * 0.3), at);
        }
        const g = a.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + 0.12);
        g.gain.setValueAtTime(0.14, t + dur - 0.3);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        n.connect(bp).connect(g).connect(a.destination);
        n.start(t);
        n.stop(t + dur + 0.2);
        // a softer splash underneath
        const s2 = noise(a, dur);
        const lp = a.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 700;
        s2.connect(lp).connect(swell(a, t, t + 0.15, 0.05, t + dur)).connect(a.destination);
        s2.start(t);
        s2.stop(t + dur);
        // bubbles, higher as the level rises
        for (let i = 0; i < 18; i++) {
            const at = t + 0.2 + Math.random() * (dur - 0.4);
            const f = 900 + 1400 * ((at - t) / dur) + Math.random() * 300;
            const o = a.createOscillator();
            o.frequency.setValueAtTime(f, at);
            o.frequency.exponentialRampToValueAtTime(f * 1.5, at + 0.03);
            o.connect(swell(a, at, at + 0.005, 0.035, at + 0.04)).connect(a.destination);
            o.start(at);
            o.stop(at + 0.05);
        }
        // the last drip
        tone(a, 1900, t + dur + 0.15, 0.06, 0.05);
    });
}
