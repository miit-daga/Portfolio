"use client";
import { useEffect, useRef } from "react";
import { cubicBezier } from "framer-motion";
import { onBeat } from "@/lib/calm";

// The hero's drifting colours (background-gradient-animation.tsx), worked out in a
// picture an eighth of the size and laid over the hero. As five large boxes under a
// filter, the browser blurred the whole window afresh for every frame of anything
// that moved in the hero, up to 120 times a second. They're under a 40px blur, so
// drawn small they look the same, and only they are drawn, 30 times a second.
//
// Everything here follows what the browser did with those boxes: the same gradients,
// paths and timings (tailwind.config.ts), hard light where they meet, the "goo"
// filter that fattens them, and the blur.

const SMALL = 8; // css px to one of the picture's
const EDGE = 120; // css px beyond the window the blur still reaches
const SIGMA = 40 / SMALL;
const ease = cubicBezier(0.25, 0.1, 0.25, 1);

/** Where an animation of three keyframes (0, 50 and 100%) has got to, 0 to 1. */
const along = (t: number, seconds: number, { back = false, even = false } = {}) => {
    const p = (t / seconds) % 1;
    const u = back ? 1 - p : p;
    const half = u < 0.5 ? 0 : 0.5;
    return half + (even ? u - half : ease((u - half) * 2) / 2);
};

const VERT = `attribute vec2 at; varying vec2 uv; void main() { uv = at * 0.5 + 0.5; gl_Position = vec4(at, 0.0, 1.0); }`;
// Each box: where a point falls on it once it's turned (about \`pivot\`) and moved back
const COLOURS = `precision highp float; varying vec2 uv;
uniform vec2 size; uniform float edge; uniform vec4 turn; uniform vec2 slide; uniform vec2 cursor; uniform float goo; uniform float pointer;
vec4 over(vec4 under, vec3 c, float a) {
    vec3 cb = under.a > 0.0 ? under.rgb / under.a : vec3(0.0);
    vec3 lit = mix(2.0 * c * cb, cb + (2.0 * c - 1.0) - cb * (2.0 * c - 1.0), step(0.5, c));
    return vec4((1.0 - under.a) * a * c + (1.0 - a) * under.rgb + a * under.a * lit, a + under.a - a * under.a);
}
float disc(vec2 p, vec2 box) {
    vec2 h = box * 0.5;
    float inside = step(abs(p.x), h.x) * step(abs(p.y), h.y);
    return inside * 0.8 * max(0.0, 1.0 - length(p) / (0.5 * length(h)));
}
vec2 turned(vec2 p, vec2 pivot, float angle) { float c = cos(angle), s = sin(angle); vec2 q = p - pivot; return vec2(c * q.x + s * q.y, -s * q.x + c * q.y) + pivot; }
void main() {
    vec2 px = vec2(uv.x, 1.0 - uv.y) * (size + 2.0 * edge) - edge;
    vec2 p = px - size * 0.5, box = size * 0.8;
    vec4 c = vec4(0.0);
    c = over(c, vec3(120.0, 180.0, 255.0) / 255.0, disc(turned(p, vec2(-400.0, 0.0), turn.x), box));
    c = over(c, vec3(150.0, 220.0, 180.0) / 255.0, disc(turned(p, vec2(400.0, 0.0), turn.y), box));
    c = over(c, vec3(220.0, 180.0, 150.0) / 255.0, 0.7 * disc(p - slide * box, box));
    c = over(c, vec3(180.0, 220.0, 255.0) / 255.0, disc(turned(p, vec2(-800.0, 800.0), turn.z), box));
    c = over(c, vec3(255.0, 190.0, 255.0) / 255.0, pointer * 0.7 * disc(px - cursor, size));
    float fat = clamp(18.0 * c.a - 8.0, 0.0, 1.0) * goo;
    float a = c.a + fat * (1.0 - c.a);
    gl_FragColor = c.a > 0.0 ? vec4(c.rgb / c.a * a, a) : vec4(0.0);
}`;
const BLUR = `precision highp float; varying vec2 uv; uniform sampler2D from; uniform vec2 step1; uniform vec4 part;
void main() {
    vec2 at = part.xy + uv * part.zw; vec4 sum = vec4(0.0); float all = 0.0;
    for (int i = -15; i <= 15; i++) { float x = float(i); float w = exp(-x * x / ${(2 * SIGMA * SIGMA).toFixed(1)}); sum += texture2D(from, at + step1 * x) * w; all += w; }
    gl_FragColor = sum / all;
}`;

function build(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
    if (!gl) return null;
    const program = (frag: string) => {
        const p = gl.createProgram()!;
        for (const [kind, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
            const s = gl.createShader(kind)!;
            gl.shaderSource(s, code);
            gl.compileShader(s);
            gl.attachShader(p, s);
            gl.deleteShader(s); // (goes when its program does)
        }
        gl.bindAttribLocation(p, 0, "at");
        gl.linkProgram(p);
        return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
    };
    const colours = program(COLOURS);
    const blur = program(BLUR);
    if (!colours || !blur) return null;
    const corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const steps = [0, 1].map(() => ({ map: gl.createTexture()!, into: gl.createFramebuffer()! }));
    const u = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name);
    const at = { size: u(colours, "size"), edge: u(colours, "edge"), turn: u(colours, "turn"), slide: u(colours, "slide"), cursor: u(colours, "cursor"), goo: u(colours, "goo"), pointer: u(colours, "pointer"), step1: u(blur, "step1"), part: u(blur, "part") };
    let [w, h, W, H] = [0, 0, 0, 0];
    return {
        resize(cssW: number, cssH: number) {
            [w, h] = [cssW, cssH];
            canvas.width = Math.max(1, Math.round(w / SMALL));
            canvas.height = Math.max(1, Math.round(h / SMALL));
            W = Math.round((w + 2 * EDGE) / SMALL);
            H = Math.round((h + 2 * EDGE) / SMALL);
            for (const { map, into } of steps) {
                gl.bindTexture(gl.TEXTURE_2D, map);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
                for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
                gl.bindFramebuffer(gl.FRAMEBUFFER, into);
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
            }
        },
        draw(t: number, pace: number, cursor: { x: number; y: number } | null, still: boolean, goo: boolean) {
            const round = Math.PI * 2;
            const across = still ? 0.25 : along(t, pace * 3.5); // (a quarter of the way is the middle)
            const swing = across < 0.5 ? across * 2 : 2 - across * 2; // out and back
            gl.viewport(0, 0, W, H);
            gl.bindFramebuffer(gl.FRAMEBUFFER, steps[0].into);
            gl.useProgram(colours);
            gl.uniform2f(at.size, w, h);
            gl.uniform1f(at.edge, EDGE);
            gl.uniform4f(at.turn, still ? 0 : along(t, pace * 3, { back: true }) * round, still ? 0 : along(t, pace * 5, { even: true }) * round, still ? 0 : along(t, pace * 4.5) * round, 0);
            gl.uniform2f(at.slide, swing - 0.5, (swing - 0.5) * 0.2);
            gl.uniform2f(at.cursor, cursor?.x ?? 0, cursor?.y ?? 0);
            gl.uniform1f(at.pointer, cursor ? 1 : 0);
            gl.uniform1f(at.goo, goo ? 1 : 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.useProgram(blur);
            gl.bindFramebuffer(gl.FRAMEBUFFER, steps[1].into);
            gl.bindTexture(gl.TEXTURE_2D, steps[0].map);
            gl.uniform2f(at.step1, 1 / W, 0);
            gl.uniform4f(at.part, 0, 0, 1, 1);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.bindTexture(gl.TEXTURE_2D, steps[1].map);
            gl.uniform2f(at.step1, 0, 1 / H);
            const e = EDGE / SMALL;
            gl.uniform4f(at.part, e / W, e / H, 1 - (2 * e) / W, 1 - (2 * e) / H);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        // (the canvas may be drawn on again, set up anew: its context is kept)
        dispose() {
            for (const { map, into } of steps) {
                gl.deleteTexture(map);
                gl.deleteFramebuffer(into);
            }
            gl.deleteProgram(colours);
            gl.deleteProgram(blur);
            gl.deleteBuffer(corners);
        },
    };
}

type Props = {
    /** Seconds the paths are measured in. */
    pace: number;
    /** Where the pointer's own colour is, eased; null on a phone, which has none. */
    cursor: { readonly current: { x: number; y: number } } | null;
    /** The filter that fattens them, which phones and Safari go without. */
    goo: boolean;
    still: boolean;
    /** It can't be drawn here: the boxes are wanted after all. */
    onFail: () => void;
};

export function HeroBlobs({ pace, cursor, goo, still, onFail }: Props) {
    const ref = useRef<HTMLCanvasElement>(null);
    const failed = useRef(onFail);
    failed.current = onFail;
    useEffect(() => {
        const canvas = ref.current;
        const box = canvas?.parentElement;
        if (!canvas || !box) return;
        const it = build(canvas);
        if (!it) return failed.current();
        const start = performance.now();
        const draw = (now: number) => it.draw(Math.max(0, now - start) / 1000, pace, cursor?.current ?? null, still, goo);
        const size = () => {
            it.resize(box.clientWidth, box.clientHeight);
            draw(performance.now());
        };
        size();
        const ro = new ResizeObserver(size);
        ro.observe(box);
        let rest: (() => void) | null = null;
        const io = new IntersectionObserver(([e]) => {
            rest?.();
            rest = e.isIntersecting && !still ? onBeat(draw) : null;
        });
        io.observe(box);
        // Held still, the pointer's colour still follows it (a frame later, once it has moved on)
        let frame = 0;
        const moved = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(draw);
        };
        if (still && cursor) box.addEventListener("mousemove", moved);
        const lost = () => failed.current();
        canvas.addEventListener("webglcontextlost", lost);
        return () => {
            canvas.removeEventListener("webglcontextlost", lost);
            box.removeEventListener("mousemove", moved);
            cancelAnimationFrame(frame);
            ro.disconnect();
            io.disconnect();
            rest?.();
            it.dispose();
        };
    }, [pace, cursor, goo, still]);
    return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
