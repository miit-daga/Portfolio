// The entry screen's sky, and both ways in, on one canvas (components/EnterScreen.tsx; the
// drawing is in draw.ts). They were layers of the page, a full-screen mask and glows that
// changed size on every frame, and the graphics chip couldn't always keep up.

import { bang, drift, fit, through, type Point, type Scene } from "./draw"
import { BANG_AT, ENTER_MS, PORTHOLE_MS } from "./times"

export type Entry = "bang" | "porthole"
type Going = { t: number; kind: Entry; c: Point; from: number; onBang: () => void; done: () => void }

const LONGEST = 34 // ms: a frame that took longer moves things on by this much, a touch slower rather than a jump

export function makeSky(canvas: HTMLCanvasElement, still: boolean) {
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    const scene: Scene = { ctx, w: 0, h: 0, stars: [] }
    let raf = 0
    let last = performance.now()
    let going: Going | null = null

    /** One step of the way in; true once it's over. */
    const enter = (g: Going, dt: number) => {
        const was = g.t
        g.t += dt
        if (g.kind === "porthole") {
            through(scene, g.t, dt / 16.7, g)
            return g.t >= PORTHOLE_MS
        }
        bang(scene, g.t)
        if (was < BANG_AT && g.t >= BANG_AT) g.onBang()
        return g.t >= ENTER_MS
    }
    const step = (now: number) => {
        const dt = Math.min(LONGEST, now - last)
        last = now
        raf = requestAnimationFrame(step)
        if (!going) return drift(scene, dt / 16.7)
        if (!enter(going, dt)) return
        cancelAnimationFrame(raf)
        going.done()
    }
    // (a still sky has no next frame to be drawn in again)
    const resize = () => {
        fit(scene)
        if (still) drift(scene, 0)
    }
    resize()
    window.addEventListener("resize", resize)
    if (!still) raf = requestAnimationFrame(step)

    return {
        /** Off: from the glass at `c`, `from` wide, or by the Big Bang from the middle. */
        go(way: Omit<Going, "t">) {
            going = { ...way, t: 0 }
        },
        stop() {
            cancelAnimationFrame(raf)
            window.removeEventListener("resize", resize)
        },
    }
}
export type Sky = NonNullable<ReturnType<typeof makeSky>>

/** Once the page behind is there and frames come steadily again: what starts then has them all. */
export function whenSteady(there: () => boolean, run: () => void) {
    const t0 = performance.now()
    let [last, good] = [t0, 0]
    const look = (now: number) => {
        good = there() && now - last < 22 ? good + 1 : 0
        last = now
        if (good >= 3 || now - t0 > 900) run()
        else requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
}
