// The black hole on the page for addresses that aren't there (app/not-found-page.tsx).
// Light is bent as a real one bends it (Schwarzschild's). Following every ray at every
// frame would be too much work, so each is followed once, as the page opens, and what it
// meets is written down: where it goes through the disc, how fast that's coming at us,
// and which way it gets out. From then on only the disc and the sky behind need drawing.

const PASS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

// (lengths in the hole's own radius)
const TRACE = `#version 300 es
precision highp float;
layout(location = 0) out vec4 near; layout(location = 1) out vec4 out_; layout(location = 2) out vec4 last;
uniform vec2 at; uniform float unit, roll;
float coming(vec3 p, vec3 d) { float r = length(p.xz), v = sqrt(.5 / max(r - 1., .2)); return sqrt(max(1. - v * v, .02)) / (1. + v * dot(normalize(vec3(-p.z, 0., p.x)), d)); }
void main() {
    vec2 q = (gl_FragCoord.xy - at) / unit; q = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * q;
    vec3 p = vec3(0., sin(.165), cos(.165)) * 30., f = normalize(-p), side = vec3(1., 0., 0.), up = cross(side, f);
    vec3 d = normalize(f * 1.42 + side * q.x + up * q.y), turn = cross(p, d); float h = dot(turn, turn);
    near = vec4(0.); last = vec4(1., 1., 0., 0.); out_ = vec4(0.); int met = 0;
    for (int i = 0; i < 420; i++) {
        float r = length(p);
        if (r < 1.01) { out_.w = 1.; break; }
        if (r > 34.) break;
        float dt = clamp(r * .045, .02, 1.); vec3 a = -1.5 * h * p / pow(r, 5.), next = p + (d + a * dt * .5) * dt; d += a * dt;
        if (p.y * next.y < 0.) {
            vec3 x = mix(p, next, p.y / (p.y - next.y)); float w = length(x.xz);
            if (w > 2.6 && w < 12.2) {
                if (met == 0) { near.xy = x.xz; last.x = coming(x, normalize(d)); } else if (met == 1) { near.zw = x.xz; last.y = coming(x, normalize(d)); } else if (met == 2) last.zw = x.xz;
                met++;
            }
        }
        p = next;
    }
    out_.xyz = normalize(d);
}`;

const DRAW = `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D near, out_, last, map; uniform float time, open, flare, sky;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float clouds(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
float streaks(float r, float a) { float w = a + 7. / sqrt(r); return clouds(vec2(r * 5.5, cos(w) * 2.2 + 3.)) * .6 + clouds(vec2(r * 2.1 + 9., sin(w) * 3.1 + cos(w))) * .6; }
vec4 disc(vec2 p, float coming) {
    float r = length(p); if (r < 2.7) return vec4(0.);
    float a = atan(p.y, p.x), s = 0.;
    // the inside goes round faster, so it would wind up for ever: one copy fades into a fresh one before it does
    for (int i = 0; i < 2; i++) { float t = fract(time * .05 + float(i) * .5); s += streaks(r, a - (t - .5) * 20. * 3.4 / pow(r, 1.5)) * (1. - abs(2. * t - 1.)); }
    float fall = pow(2.9 / r, 1.9) * smoothstep(2.7, 3.3, r) * smoothstep(12., 6.5, r) * smoothstep(r - 1.6, r, 2.6 + 11.5 * open);
    float b = fall * (.25 + 1.6 * s * s) * pow(coming, 3.6) * 4.2 * (1. + flare * exp(-(r - 2.7) * .45));
    vec3 c = mix(vec3(1., .36, .08), vec3(1., .86, .66), clamp(b * .75, 0., 1.)); c = mix(c, vec3(.86, .92, 1.), smoothstep(1.4, 4., b) * .7);
    return vec4(c * b, clamp(b * 1.5, 0., .96));
}
vec3 behind(vec3 d) {
    float t = time * .012 + 2.5; d.xz = mat2(cos(t), -sin(t), sin(t), cos(t)) * d.xz; d.xy = mat2(.62, -.785, .785, .62) * d.xy;
    vec3 c = textureLod(map, vec2(.5 - atan(d.z, d.x) / 6.2831853, .5 - asin(clamp(d.y, -1., 1.)) / 3.14159265), 0.).rgb;
    return pow(c, vec3(1.6)) * 1.5 * sky;
}
void main() {
    ivec2 i = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(near, i, 0), e = texelFetch(out_, i, 0), l = texelFetch(last, i, 0);
    vec4 c = disc(a.xy, l.x), k = disc(a.zw, l.y); c += (1. - c.a) * k; k = disc(l.zw, 1.); c += (1. - c.a) * k;
    if (e.w < .5) c.rgb += (1. - c.a) * behind(e.xyz);
    o = vec4(pow(1. - exp(-c.rgb * 1.25), vec3(1. / 2.1)), 1.);
}`;

const TRACED = ["near", "out_", "last"] as const;
const STRIPS = 10; // the rays are followed a strip at a time, a frame apart, so nothing else waits
const MOST = 1500; // pixels across: the disc is soft, and finer than this doesn't show

/** Where its middle is, in the page's pixels from the top left, and how big it's drawn (its disc is about as wide as `unit`). */
export type Place = { x: number; y: number; unit: number; roll: number };
/** What GSAP moves: how far out the disc has formed, how bright it has just flared, and the sky behind coming up. */
export type Film = { open: number; flare: number; sky: number };

function program(gl: WebGL2RenderingContext, fragment: string) {
    const p = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, PASS], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const s = gl.createShader(kind)!;
        gl.shaderSource(s, text);
        gl.compileShader(s);
        gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, "p");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`The black hole's shader: ${gl.getProgramInfoLog(p)}`);
    return p;
}

function plainTexture(gl: WebGL2RenderingContext) {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    return t;
}

/** The Milky Way (NASA's star map), black until it's in. */
function loadSky(gl: WebGL2RenderingContext, ready: () => void) {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
    const im = new Image();
    im.onload = () => {
        if (gl.isContextLost()) return;
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        ready();
    };
    im.src = "/arcade/sky.webp";
    return t;
}

/** Fresh sheets, `w` by `h`, for the rays to be written down on. */
function layOut(gl: WebGL2RenderingContext, book: WebGLFramebuffer | null, sheets: WebGLTexture[], w: number, h: number) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, book);
    sheets.forEach((t, i) => {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
    });
    gl.drawBuffers(sheets.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
}

/** Null where the browser can't draw it. `onSky` is called when the stars behind are in. */
export function makeHole(canvas: HTMLCanvasElement, onSky: () => void) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    if (!gl || !(gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float"))) return null;
    const [trace, draw] = [program(gl, TRACE), program(gl, DRAW)];
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const written = TRACED.map(() => plainTexture(gl));
    const book = gl.createFramebuffer();
    const sky = loadSky(gl, onSky);
    let [strip, k] = [STRIPS, 1];

    /** Starts the rays again, for a place on the page. */
    const aim = ({ x, y, unit, roll }: Place) => {
        k = Math.min(window.devicePixelRatio || 1, MOST / Math.max(canvas.clientWidth, canvas.clientHeight));
        const [w, h] = [Math.round(canvas.clientWidth * k), Math.round(canvas.clientHeight * k)];
        Object.assign(canvas, { width: w, height: h });
        layOut(gl, book, written, w, h);
        gl.useProgram(trace);
        gl.uniform2f(gl.getUniformLocation(trace, "at"), x * k, h - y * k);
        gl.uniform1f(gl.getUniformLocation(trace, "unit"), unit * k);
        gl.uniform1f(gl.getUniformLocation(trace, "roll"), roll);
        strip = 0;
    };
    const follow = () => {
        const [w, h] = [canvas.width, canvas.height];
        gl.bindFramebuffer(gl.FRAMEBUFFER, book);
        gl.viewport(0, 0, w, h);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, Math.floor((strip * h) / STRIPS), w, Math.ceil(h / STRIPS) + 1);
        gl.useProgram(trace);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
        strip++;
    };
    const paint = (film: Film, seconds: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(draw);
        [...written, sky].forEach((t, i) => {
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, t);
            gl.uniform1i(gl.getUniformLocation(draw, [...TRACED, "map"][i]), i);
        });
        gl.activeTexture(gl.TEXTURE0);
        for (const [n, v] of Object.entries({ ...film, time: seconds })) gl.uniform1f(gl.getUniformLocation(draw, n), v);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    return {
        aim,
        /** The next frame; true once every ray has been followed, and it's being drawn. */
        step(film: Film, seconds: number) {
            if (strip < STRIPS) {
                follow();
                return false;
            }
            paint(film, seconds);
            return true;
        },
        dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
    };
}
