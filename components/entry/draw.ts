// The entry screen's drawing (entry/sky.ts runs it): the stars, the black they're in, the
// opening cut in it, its bright rim, and the Big Bang's sparks.

import { BANG_AT, COLLAPSE_MS, PORTHOLE_MS, RING_MS } from "./times"

export type Point = { x: number; y: number }
type Star = { x: number; y: number; z: number; pz: number; color: string }
/** What there is to draw on, its size and its stars. */
export type Scene = { ctx: CanvasRenderingContext2D; w: number; h: number; stars: Star[] }

const STAR_COLORS = ["#ffffff", "#ffffff", "#ffffff", "#99f6e4", "#bfe3f5"]
const IDLE_SPEED = 0.0035
const FULL = Math.PI * 2

const SPARKS = Array.from({ length: 34 }, (_, i) => {
    const a = (i / 34) * Math.PI * 2 + ((i * 37) % 10) / 20
    return { a, d: 0.35 + ((i * 53) % 40) / 100, r: (2 + ((i * 29) % 4)) / 2, c: i % 3 === 0 ? "#bfe3f5" : i % 3 === 1 ? "#99f6e4" : "#ffffff", delay: ((i * 17) % 10) * 10 }
})

/** The curve CSS calls cubic-bezier(x1, y1, x2, y2). */
function bezier(x1: number, y1: number, x2: number, y2: number) {
    const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
    return (x: number) => {
        let [lo, hi] = [0, 1]
        for (let i = 0; i < 18; i++) {
            const mid = (lo + hi) / 2
            if (at(x1, x2, mid) < x) lo = mid
            else hi = mid
        }
        return at(y1, y2, (lo + hi) / 2)
    }
}
const THROUGH = bezier(0.7, 0, 0.2, 1)
const BURST = bezier(0.16, 1, 0.3, 1)
const within = (v: number) => Math.min(1, Math.max(0, v))

function newStar(s: Star) {
    s.x = (Math.random() * 2 - 1) * 0.9
    s.y = (Math.random() * 2 - 1) * 0.9
    s.z = Math.random() * 0.9 + 0.1
    s.pz = s.z
    s.color = STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)]
}

/** The canvas at the window's size, with as many stars as suit it. */
export function fit(scene: Scene) {
    const { ctx } = scene
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const [w, h] = [window.innerWidth, window.innerHeight]
    ctx.canvas.width = Math.floor(w * dpr)
    ctx.canvas.height = Math.floor(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const stars = Array.from({ length: Math.min(190, Math.max(70, Math.floor((w * h) / 9000))) }, () => {
        const s = {} as Star
        newStar(s)
        return s
    })
    Object.assign(scene, { w, h, stars })
}

function line(ctx: CanvasRenderingContext2D, [from, to]: [Point, Point], width: number, color: string) {
    ctx.strokeStyle = color
    ctx.lineWidth = Math.max(0.6, width)
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
}

function dot(ctx: CanvasRenderingContext2D, at: Point, radius: number) {
    ctx.beginPath()
    ctx.arc(at.x, at.y, radius, 0, FULL)
    ctx.fill()
}

function place({ w, h }: Scene, s: Star, z: number, c: Point) {
    const scale = Math.min(w, h) * 0.5
    return { x: c.x + (s.x / z) * scale, y: c.y + (s.y / z) * scale }
}

/** The stars outward from a point; past the edge, or upon you, they begin again far off. */
function fly(scene: Scene, c: Point, { speed, edge }: { speed: number; edge: number }, draw: (s: Star, now: Point, depth: number) => void) {
    const { w, h } = scene
    const seen = (v: number, size: number) => v >= -edge && v <= size + edge
    for (const s of scene.stars) {
        s.pz = s.z
        s.z -= speed
        const now = s.z > 0.04 ? place(scene, s, s.z, c) : null
        if (now && seen(now.x, w) && seen(now.y, h)) draw(s, now, 1 - s.z)
        else newStar(s)
    }
    scene.ctx.globalAlpha = 1
}

/** The black over the site; the opening is cut in it later. */
function cover({ ctx, w, h }: Scene) {
    ctx.globalAlpha = 1
    ctx.fillStyle = "#000"
    ctx.fillRect(0, 0, w, h)
}

function open({ ctx }: Scene, c: Point, radius: number) {
    ctx.globalCompositeOperation = "destination-out"
    dot(ctx, c, radius)
    ctx.globalCompositeOperation = "source-over"
}

/** The opening's bright edge: a line, and its glow as a few wider, fainter ones. */
function rim({ ctx }: Scene, c: Point, radius: number, { color, alpha }: { color: string; alpha: number }) {
    if (alpha <= 0) return
    ctx.beginPath()
    ctx.arc(c.x, c.y, radius + 3, 0, FULL)
    ctx.strokeStyle = "#2dd4bf"
    for (const [width, a] of [[46, 0.05], [30, 0.08], [17, 0.13], [8, 0.24]]) {
        ctx.globalAlpha = a * alpha
        ctx.lineWidth = width
        ctx.stroke()
    }
    ctx.globalAlpha = 0.9 * alpha
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.globalAlpha = 1
}

/** Full until `from` of the way, then gone by the end. */
const fading = (x: number, from: number) => (x < from ? 1 : 1 - (x - from) / (1 - from))
const reachOf = ({ w, h }: Scene, c: Point) => Math.hypot(Math.max(c.x, w - c.x), Math.max(c.y, h - c.y)) + 40

/** Waiting for the visitor: the stars drift by. `dt` in sixtieths of a second. */
export function drift(scene: Scene, dt: number) {
    const { ctx, w, h } = scene
    cover(scene)
    fly(scene, { x: w / 2, y: h / 2 }, { speed: IDLE_SPEED * dt, edge: 50 }, (s, now, depth) => {
        ctx.globalAlpha = Math.min(1, 0.25 + depth * 0.75)
        ctx.fillStyle = s.color
        dot(ctx, now, Math.max(0.4, depth * 1.5))
    })
}

/** Through the porthole, `t` ms in: from the glass at `c`, `from` wide. */
export function through(scene: Scene, t: number, dt: number, { c, from }: { c: Point; from: number }) {
    const { ctx } = scene
    const x = within(t / PORTHOLE_MS)
    const fast = Math.sin(Math.PI * Math.min(1, x * 1.15))
    cover(scene)
    fly(scene, c, { speed: (IDLE_SPEED + fast * fast * 0.12) * dt, edge: 80 }, (s, now, depth) => {
        ctx.globalAlpha = Math.min(1, 0.3 + depth * 0.7) * (1 - x * 0.6)
        line(ctx, [place(scene, s, s.pz, c), now], depth * 2.2, s.color)
    })
    const radius = from + (reachOf(scene, c) - from) * THROUGH(x)
    open(scene, c, radius)
    rim(scene, c, radius, { color: "#5eead4", alpha: fading(x, 0.55) })
}

/** Every star streaks in to the middle and is gone. */
function collapse(scene: Scene, p: number, c: Point) {
    const { ctx } = scene
    const [k, before] = [1 - within(p) ** 3, 1 - within(p - 0.08) ** 3]
    if (k <= 0.001) return
    for (const s of scene.stars) {
        const now = place(scene, s, s.z, c)
        const drawn = (much: number) => ({ x: c.x + (now.x - c.x) * much, y: c.y + (now.y - c.y) * much })
        ctx.globalAlpha = Math.min(1, 0.35 + (1 - s.z) * 0.65) * Math.min(1, k * 3)
        line(ctx, [drawn(before), drawn(k)], (1 - s.z) * 2, s.color)
    }
    ctx.globalAlpha = 1
}

function sparks({ ctx }: Scene, t: number, c: Point) {
    for (const sp of SPARKS) {
        const p = BURST(within((t - sp.delay) / 1200))
        if (p >= 1) continue
        const at = { x: c.x + Math.cos(sp.a) * sp.d * 1200 * p, y: c.y + Math.sin(sp.a) * sp.d * 800 * p }
        ctx.fillStyle = sp.c
        for (const [size, a] of [[sp.r + 4, 0.18], [sp.r, 1]]) {
            ctx.globalAlpha = a * (1 - p)
            dot(ctx, at, size)
        }
    }
    ctx.globalAlpha = 1
}

/** The Big Bang, `t` ms in. */
export function bang(scene: Scene, t: number) {
    const c = { x: scene.w / 2, y: scene.h / 2 }
    cover(scene)
    if (t < BANG_AT) return collapse(scene, t / COLLAPSE_MS, c)
    const x = within((t - BANG_AT) / RING_MS)
    const radius = reachOf(scene, c) * BURST(x)
    open(scene, c, radius)
    rim(scene, c, radius, { color: "#ccfbf1", alpha: fading(x, 0.6) })
    sparks(scene, t - BANG_AT, c)
}
