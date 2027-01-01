// The resume computer's sounds (retro-computer.tsx), synthesised with the
// Web Audio API, no files. They only ever start from the visitor's own click
// (the yellow button, the start-up it replays), so the automatic start-up on
// arrival stays silent, as browsers require.

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
}

// Only once the visitor has clicked something: before that the context is not allowed to run
const live = () => (ctx && ctx.state === "running" ? ctx : null);

function noise(a: AudioContext, seconds: number) {
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * seconds), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    src.buffer = buf;
    return src;
}

function env(a: AudioContext, g: GainNode, t: number, peak: number, attack: number, hold: number, release: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
}

// When a sound starts and stops, and its envelope in between (as env() takes it)
type Shape = { start: number; stop: number; peak: number; attack: number; hold: number; release: number };

/** A burst of noise through one filter. */
function hiss(a: AudioContext, s: Shape & { length: number; type: BiquadFilterType; freq: number; q?: number }) {
    const n = noise(a, s.length);
    const filter = a.createBiquadFilter();
    filter.type = s.type;
    filter.frequency.value = s.freq;
    if (s.q !== undefined) filter.Q.value = s.q;
    const g = a.createGain();
    env(a, g, s.start, s.peak, s.attack, s.hold, s.release);
    n.connect(filter).connect(g).connect(a.destination);
    n.start(s.start);
    n.stop(s.stop);
}

/** One oscillator gliding from one pitch to another, getting there at `by`. */
function sweep(a: AudioContext, s: Shape & { type?: OscillatorType; from: number; to: number; by: number }) {
    const o = a.createOscillator();
    if (s.type) o.type = s.type;
    o.frequency.setValueAtTime(s.from, s.start);
    o.frequency.exponentialRampToValueAtTime(s.to, s.by);
    const g = a.createGain();
    env(a, g, s.start, s.peak, s.attack, s.hold, s.release);
    o.connect(g).connect(a.destination);
    o.start(s.start);
    o.stop(s.stop);
}

// A switch's mechanical click
function click(a: AudioContext, t: number, level: number) {
    hiss(a, { length: 0.03, type: "highpass", freq: 2200, start: t, stop: t + 0.04, peak: level, attack: 0.001, hold: 0.002, release: 0.025 });
}

/** Power on: the switch, the tube degaussing ("thoom" with a buzz), a faint whine as it warms. */
export function playPowerOn() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.02;
    click(a, t, 0.6);

    // degauss: a low tone that sags, with a mains buzz on it
    const hum = a.createOscillator();
    hum.type = "sawtooth";
    hum.frequency.setValueAtTime(95, t + 0.05);
    hum.frequency.exponentialRampToValueAtTime(48, t + 0.9);
    const lp = a.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    const hg = a.createGain();
    env(a, hg, t + 0.05, 0.28, 0.03, 0.25, 0.6);
    hum.connect(lp).connect(hg).connect(a.destination);
    hum.start(t + 0.05);
    hum.stop(t + 1);

    // the boom under it
    sweep(a, { from: 70, to: 35, by: t + 0.5, start: t + 0.05, stop: t + 0.6, peak: 0.5, attack: 0.01, hold: 0.05, release: 0.45 });

    // the high whine of the flyback, faint and fading in
    const whine = a.createOscillator();
    whine.frequency.value = 7800;
    const wg = a.createGain();
    wg.gain.setValueAtTime(0.0001, t + 0.3);
    wg.gain.exponentialRampToValueAtTime(0.012, t + 0.8);
    wg.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    whine.connect(wg).connect(a.destination);
    whine.start(t + 0.3);
    whine.stop(t + 2.5);
}

/** Power off: the switch, and the picture collapsing with a falling zap and a crackle. */
export function playPowerOff() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.02;
    click(a, t, 0.6);

    // the zap, then the crackle
    sweep(a, { type: "triangle", from: 1400, to: 60, by: t + 0.32, start: t + 0.02, stop: t + 0.4, peak: 0.22, attack: 0.005, hold: 0.03, release: 0.3 });
    hiss(a, { length: 0.35, type: "bandpass", freq: 3000, q: 0.7, start: t + 0.02, stop: t + 0.4, peak: 0.12, attack: 0.005, hold: 0.02, release: 0.3 });
}

/** The PC speaker's beep when the self test passes. Silent unless sound is already allowed. */
export function playPostBeep() {
    const a = live();
    if (!a) return;
    const t = a.currentTime + 0.01;
    const o = a.createOscillator();
    o.type = "square";
    o.frequency.value = 880;
    const g = a.createGain();
    env(a, g, t, 0.06, 0.003, 0.11, 0.02);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + 0.16);
}

/** A disk seek: a soft tick, for the drive light. */
export function playDiskTick() {
    const a = live();
    if (!a) return;
    click(a, a.currentTime + 0.005, 0.12);
}

/** A dot-matrix printer: lines of rasping print-head chatter, each followed by a paper feed. */
export function playPrinter(lines: number, lineSeconds: number) {
    const a = audio();
    if (!a) return;
    let t = a.currentTime + 0.05;
    for (let i = 0; i < lines; i++) {
        // the head: a buzz chopped into dots
        const head = a.createOscillator();
        head.type = "square";
        head.frequency.value = i % 2 ? 330 : 290;
        const chop = a.createOscillator();
        chop.type = "square";
        chop.frequency.value = 55 + (i % 3) * 8;
        const chopGain = a.createGain();
        chopGain.gain.value = 0.5;
        const g = a.createGain();
        g.gain.value = 0;
        chop.connect(chopGain).connect(g.gain);
        const bp = a.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1800;
        bp.Q.value = 0.8;
        const out = a.createGain();
        env(a, out, t, 0.09, 0.01, lineSeconds - 0.04, 0.02);
        head.connect(g).connect(bp).connect(out).connect(a.destination);
        head.start(t);
        chop.start(t);
        head.stop(t + lineSeconds);
        chop.stop(t + lineSeconds);
        // the paper advancing a line
        hiss(a, { length: 0.08, type: "lowpass", freq: 900, start: t + lineSeconds, stop: t + lineSeconds + 0.09, peak: 0.08, attack: 0.005, hold: 0.03, release: 0.04 });
        t += lineSeconds + 0.09;
    }
}

/** Degauss: the tube's coil firing, a deep "thwum" that shudders and fades. */
export function playDegauss() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.02;
    click(a, t, 0.4);
    const o = a.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(60, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 1.2);
    const lp = a.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 300;
    const wob = a.createOscillator();
    wob.frequency.value = 9;
    const wobGain = a.createGain();
    wobGain.gain.value = 0.18;
    const g = a.createGain();
    env(a, g, t, 0.45, 0.02, 0.15, 1.0);
    wob.connect(wobGain).connect(g.gain);
    o.connect(lp).connect(g).connect(a.destination);
    o.start(t);
    wob.start(t);
    o.stop(t + 1.3);
    wob.stop(t + 1.3);
}

/** A dial-up modem: dial tones, the ring, then the handshake's squeal and hiss. About 4 seconds. */
export function playModem() {
    const a = audio();
    if (!a) return;
    let t = a.currentTime + 0.05;
    const tone = (f1: number, f2: number, start: number, dur: number, level = 0.08) => {
        [f1, f2].forEach((f) => {
            const o = a.createOscillator();
            o.frequency.value = f;
            const g = a.createGain();
            env(a, g, start, level, 0.005, dur - 0.02, 0.015);
            o.connect(g).connect(a.destination);
            o.start(start);
            o.stop(start + dur + 0.02);
        });
    };
    // DTMF digits of a short number
    const keys: [number, number][] = [[697, 1209], [770, 1336], [852, 1477], [941, 1336], [697, 1336], [770, 1209]];
    keys.forEach(([f1, f2]) => {
        tone(f1, f2, t, 0.08);
        t += 0.12;
    });
    t += 0.15;
    // ring back
    tone(440, 480, t, 0.6, 0.05);
    t += 0.8;
    // answer tone, then the squeal sweeping, then static
    tone(2100, 2100, t, 0.5, 0.05);
    t += 0.5;
    const sq = a.createOscillator();
    sq.type = "triangle";
    sq.frequency.setValueAtTime(1200, t);
    sq.frequency.linearRampToValueAtTime(2400, t + 0.3);
    sq.frequency.linearRampToValueAtTime(980, t + 0.6);
    const sg = a.createGain();
    env(a, sg, t, 0.06, 0.02, 0.5, 0.1);
    sq.connect(sg).connect(a.destination);
    sq.start(t);
    sq.stop(t + 0.65);
    t += 0.6;
    hiss(a, { length: 1.1, type: "bandpass", freq: 1800, q: 0.5, start: t, stop: t + 1.1, peak: 0.07, attack: 0.05, hold: 0.8, release: 0.2 });
}

/** A disk pushed into the drive: a plastic slide and the latch catching. */
export function playFloppyInsert() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.02;
    // the slide
    hiss(a, { length: 0.18, type: "bandpass", freq: 1200, start: t, stop: t + 0.2, peak: 0.12, attack: 0.02, hold: 0.08, release: 0.06 });
    click(a, t + 0.17, 0.55);
    // the latch's thunk
    sweep(a, { from: 180, to: 70, by: t + 0.25, start: t + 0.17, stop: t + 0.3, peak: 0.3, attack: 0.003, hold: 0.02, release: 0.07 });
}

/** The drive reading: its motor spinning up and the head stepping across the disk. */
export function playFloppyRead(seconds: number) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.02;
    // the spindle motor
    const motor = a.createOscillator();
    motor.type = "sawtooth";
    motor.frequency.setValueAtTime(60, t);
    motor.frequency.linearRampToValueAtTime(100, t + 0.3);
    const mlp = a.createBiquadFilter();
    mlp.type = "lowpass";
    mlp.frequency.value = 260;
    const mg = a.createGain();
    env(a, mg, t, 0.07, 0.15, seconds - 0.3, 0.15);
    motor.connect(mlp).connect(mg).connect(a.destination);
    motor.start(t);
    motor.stop(t + seconds + 0.05);
    // the head stepping: buzzy ticks in runs
    let s = t + 0.25;
    while (s < t + seconds - 0.1) {
        const run = 3 + Math.floor(Math.random() * 6);
        for (let i = 0; i < run; i++) {
            const o = a.createOscillator();
            o.type = "square";
            o.frequency.value = 420 + Math.random() * 160;
            const g = a.createGain();
            env(a, g, s, 0.05, 0.002, 0.012, 0.02);
            o.connect(g).connect(a.destination);
            o.start(s);
            o.stop(s + 0.04);
            s += 0.035;
        }
        s += 0.08 + Math.random() * 0.12;
    }
}

/** The eject button: the spring kicking the disk out. */
export function playFloppyEject() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.02;
    click(a, t, 0.5);
    // the spring's boing
    sweep(a, { type: "triangle", from: 260, to: 120, by: t + 0.18, start: t + 0.03, stop: t + 0.22, peak: 0.18, attack: 0.004, hold: 0.03, release: 0.12 });
}

/** The alien's voice: a run of quick, rising and falling chirps. */
export function playAlienChirps(count: number) {
    const a = audio();
    if (!a) return;
    let t = a.currentTime + 0.02;
    for (let i = 0; i < count; i++) {
        const f = 700 + Math.random() * 900;
        sweep(a, { from: f, to: f * (Math.random() > 0.5 ? 1.8 : 0.55), by: t + 0.09, start: t, stop: t + 0.12, peak: 0.07, attack: 0.005, hold: 0.05, release: 0.04 });
        t += 0.1 + Math.random() * 0.06;
    }
}
