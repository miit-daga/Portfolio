import { BANG_AT, ENTER_MS, PORTHOLE_MS } from "./times"

// What the two entries sound like (components/EnterScreen.tsx), all of it made here

// The browser's sound engine takes a while to open, long enough to freeze the entry if
// it's opened on the click: so it's opened while the screen is up, and only woken then
let sound: AudioContext | null = null
// What the sounds are cut from, made while the screen is up too, a piece at a time: three
// seconds of noise, and the echo of a vast space
let noiseBank: AudioBuffer | null = null
let echo: AudioBuffer | null = null
const ECHO_S = 3.2
function fillNoise(a: AudioContext) {
    const buf = a.createBuffer(1, a.sampleRate * 3, a.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    return buf
}
function fillEcho(a: AudioContext) {
    const len = Math.floor(a.sampleRate * ECHO_S)
    const buf = a.createBuffer(2, len, a.sampleRate)
    for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c)
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
    }
    return buf
}
const whenIdle = (run: () => void) => (window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 1500 }) : window.setTimeout(run, 80))
export function openSound() {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC || sound) return
    const a = (sound = new AC())
    whenIdle(() => {
        noiseBank ??= fillNoise(a)
        whenIdle(() => (echo ??= fillEcho(a)))
    })
}
/** On the click itself, which is when the browser lets a page make a sound. */
export function wakeSound() {
    try {
        openSound()
        if (sound?.state === "suspended") sound.resume().catch(() => {})
    } catch {
        /* no sound */
    }
}
/** For an entry that makes no sound: nothing is left open. */
export function shutSound() {
    sound?.close().catch(() => {})
    sound = null
}
function takeSound() {
    wakeSound()
    const a = sound
    sound = null // (each entry closes its own when it's done)
    return a
}
/** So much of the noise, from somewhere in it. */
function noiseOf(a: AudioContext, seconds: number) {
    const src = a.createBufferSource()
    src.buffer = noiseBank ??= fillNoise(a)
    const from = Math.random() * Math.max(0, 3 - seconds)
    return { src, start: (at: number) => src.start(at, from, seconds) }
}

// Quieter than the bang: a glassy chime as the window opens, an airy rush
// rising as you fly at it, and a soft swell as you pass through
export function playPorthole() {
    try {
        const a = takeSound()
        if (!a) return
        const t = a.currentTime + 0.02
        const dur = PORTHOLE_MS / 1000
        const out = a.createGain()
        out.gain.value = 0.9
        out.connect(a.destination)
        // the chime
        ;[1318.5, 1975.5, 2637].forEach((f, i) => {
            const o = a.createOscillator()
            o.frequency.value = f
            const g = a.createGain()
            const at = t + i * 0.06
            g.gain.setValueAtTime(0.0001, at)
            g.gain.exponentialRampToValueAtTime(0.05 - i * 0.012, at + 0.02)
            g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4)
            o.connect(g).connect(out)
            o.start(at)
            o.stop(at + 1.5)
        })
        // the rush of air, rising
        const rush = noiseOf(a, dur + 0.4)
        const bp = a.createBiquadFilter()
        bp.type = "bandpass"
        bp.Q.value = 0.8
        bp.frequency.setValueAtTime(300, t)
        bp.frequency.exponentialRampToValueAtTime(2800, t + dur * 0.75)
        bp.frequency.exponentialRampToValueAtTime(900, t + dur + 0.3)
        const rg = a.createGain()
        rg.gain.setValueAtTime(0.0001, t)
        rg.gain.exponentialRampToValueAtTime(0.12, t + dur * 0.7)
        rg.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35)
        rush.src.connect(bp).connect(rg).connect(out)
        rush.start(t)
        // the swell, passing through
        const o = a.createOscillator()
        o.type = "triangle"
        o.frequency.setValueAtTime(90, t + dur * 0.6)
        o.frequency.exponentialRampToValueAtTime(180, t + dur)
        const lp = a.createBiquadFilter()
        lp.type = "lowpass"
        lp.frequency.value = 600
        const og = a.createGain()
        og.gain.setValueAtTime(0.0001, t + dur * 0.6)
        og.gain.exponentialRampToValueAtTime(0.18, t + dur * 0.85)
        og.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6)
        o.connect(lp).connect(og).connect(out)
        o.start(t + dur * 0.6)
        o.stop(t + dur + 0.7)
        window.setTimeout(() => a.close().catch(() => {}), PORTHOLE_MS + 2500)
    } catch {
        /* no sound, still a window */
    }
}

// A rush as everything is drawn in, cut dead just before the bang so it lands
// on silence; then the bang itself, in layers: a crack, a punch pitched where
// laptop speakers can play it, a rumble falling away and a long tail as if in
// a vast space, all driven through saturation and a compressor for weight.
// Made here, on the click that starts it
export function playBigBang() {
    try {
        const a = takeSound()
        if (!a) return
        const t = a.currentTime + 0.02
        const b = t + BANG_AT / 1000
        const env = (g: GainNode, at: number, peak: number, attack: number, decay: number) => {
            g.gain.setValueAtTime(0.0001, at)
            g.gain.exponentialRampToValueAtTime(peak, at + attack)
            g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay)
        }

        // the master: saturation, then a compressor, for loudness without clipping
        const shaper = a.createWaveShaper()
        const curve = new Float32Array(1024)
        for (let i = 0; i < curve.length; i++) {
            const x = (i / (curve.length - 1)) * 2 - 1
            curve[i] = Math.tanh(x * 2.2)
        }
        shaper.curve = curve
        const comp = a.createDynamicsCompressor()
        comp.threshold.value = -18
        comp.knee.value = 8
        comp.ratio.value = 6
        comp.attack.value = 0.002
        comp.release.value = 0.4
        const master = a.createGain()
        master.gain.value = 1.55
        shaper.connect(comp).connect(master).connect(a.destination)
        // a vast space: a convolver on a decaying noise tail
        const room = a.createConvolver()
        room.buffer = echo ??= fillEcho(a)
        const wet = a.createGain()
        wet.gain.value = 0.55
        room.connect(wet).connect(comp)

        // the rush: rising, faster and brighter, then cut before the bang
        const rushEnd = b - 0.09
        const rush = noiseOf(a, BANG_AT / 1000)
        const bp = a.createBiquadFilter()
        bp.type = "bandpass"
        bp.Q.value = 1.2
        bp.frequency.setValueAtTime(150, t)
        bp.frequency.exponentialRampToValueAtTime(3500, rushEnd)
        const rg = a.createGain()
        rg.gain.setValueAtTime(0.0001, t)
        rg.gain.exponentialRampToValueAtTime(0.18, rushEnd - 0.02)
        rg.gain.linearRampToValueAtTime(0.0001, rushEnd)
        rush.src.connect(bp).connect(rg).connect(shaper)
        rush.start(t)
        rush.src.stop(rushEnd + 0.02)
        const rise = a.createOscillator()
        rise.type = "sawtooth"
        rise.frequency.setValueAtTime(60, t + 0.2)
        rise.frequency.exponentialRampToValueAtTime(420, rushEnd)
        const riseLp = a.createBiquadFilter()
        riseLp.type = "lowpass"
        riseLp.frequency.value = 900
        const riseG = a.createGain()
        riseG.gain.setValueAtTime(0.0001, t + 0.2)
        riseG.gain.exponentialRampToValueAtTime(0.07, rushEnd - 0.02)
        riseG.gain.linearRampToValueAtTime(0.0001, rushEnd)
        rise.connect(riseLp).connect(riseG).connect(shaper)
        rise.start(t + 0.2)
        rise.stop(rushEnd + 0.02)

        // the crack: a very short, very loud burst of everything
        const crack = noiseOf(a, 0.08)
        const crackHp = a.createBiquadFilter()
        crackHp.type = "highpass"
        crackHp.frequency.value = 500
        const cg = a.createGain()
        env(cg, b, 1.2, 0.002, 0.07)
        crack.src.connect(crackHp).connect(cg)
        cg.connect(shaper)
        cg.connect(room)
        crack.start(b)

        // the punch: a pitched thump from 170 Hz down, where small speakers still reach
        const punch = a.createOscillator()
        punch.type = "triangle"
        punch.frequency.setValueAtTime(170, b)
        punch.frequency.exponentialRampToValueAtTime(45, b + 0.5)
        const pg = a.createGain()
        env(pg, b, 1.0, 0.004, 0.9)
        punch.connect(pg)
        pg.connect(shaper)
        pg.connect(room)
        punch.start(b)
        punch.stop(b + 1)
        // the body: a burst in the mids, where laptop speakers are loudest
        const body = noiseOf(a, 0.7)
        const bodyBp = a.createBiquadFilter()
        bodyBp.type = "bandpass"
        bodyBp.Q.value = 0.9
        bodyBp.frequency.setValueAtTime(700, b)
        bodyBp.frequency.exponentialRampToValueAtTime(220, b + 0.6)
        const bg = a.createGain()
        env(bg, b, 1.1, 0.003, 0.6)
        body.src.connect(bodyBp).connect(bg)
        bg.connect(shaper)
        bg.connect(room)
        body.start(b)
        const growl = a.createOscillator()
        growl.type = "square"
        growl.frequency.setValueAtTime(110, b)
        growl.frequency.exponentialRampToValueAtTime(48, b + 0.7)
        const growlLp = a.createBiquadFilter()
        growlLp.type = "lowpass"
        growlLp.frequency.value = 1200
        const gg = a.createGain()
        env(gg, b, 0.35, 0.005, 0.8)
        growl.connect(growlLp).connect(gg).connect(shaper)
        growl.start(b)
        growl.stop(b + 0.9)
        // and the sub under it, for anyone with speakers that can
        const sub = a.createOscillator()
        sub.frequency.setValueAtTime(70, b)
        sub.frequency.exponentialRampToValueAtTime(26, b + 1.8)
        const sg = a.createGain()
        env(sg, b, 0.9, 0.01, 2)
        sub.connect(sg).connect(shaper)
        sub.start(b)
        sub.stop(b + 2.1)

        // the rumble: noise that starts bright and falls into a low roll
        const rumble = noiseOf(a, 3)
        const rlp = a.createBiquadFilter()
        rlp.type = "lowpass"
        rlp.Q.value = 0.8
        rlp.frequency.setValueAtTime(5000, b)
        rlp.frequency.exponentialRampToValueAtTime(90, b + 2.6)
        const rug = a.createGain()
        env(rug, b, 0.8, 0.01, 2.8)
        rumble.src.connect(rlp).connect(rug)
        rug.connect(shaper)
        rug.connect(room)
        rumble.start(b)

        // the shimmer, as the light clears
        ;[1318, 1760, 2637].forEach((f, i) => {
            const so = a.createOscillator()
            so.frequency.value = f
            const shg = a.createGain()
            const at = b + 0.35 + i * 0.09
            env(shg, at, 0.05, 0.05, 1.3)
            so.connect(shg)
            shg.connect(comp)
            shg.connect(room)
            so.start(at)
            so.stop(at + 1.5)
        })
        window.setTimeout(() => a.close().catch(() => {}), ENTER_MS + 5000)
    } catch {
        /* no sound, still a Big Bang */
    }
}
