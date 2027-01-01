import type { Basis, Turn } from "@/lib/telescope";

// The sky itself, on a canvas (sky.tsx): the Milky Way from NASA's star map, the 7,000
// brightest stars over it as points, so they stay sharp, and the ground, which can be
// seen through: half the sky is always under it.

const PASS = `#version 300 es
in vec2 p; out vec2 at; void main() { at = p; gl_Position = vec4(p, 0., 1.); }`;
const SKY = `#version 300 es
precision highp float;
in vec2 at; uniform vec2 slope; uniform vec3 right, up, ahead; uniform mat3 turn; uniform sampler2D map; out vec4 o;
void main() {
    vec3 d = normalize(ahead + right * at.x * slope.x + up * at.y * slope.y);
    vec3 s = d * turn; // (back from here to among the stars)
    vec3 c = textureLod(map, vec2(.5 - atan(s.y, s.x) / 6.2831853, .5 - asin(clamp(s.z, -1., 1.)) / 3.14159265), 0.).rgb;
    c = pow(c, vec3(1.15)) * 1.9;
    float h = d.z;
    float air = exp(-max(h, 0.) * 7.);
    c = c * (1. - .75 * air) + vec3(.035, .062, .085) * air;
    float below = smoothstep(.002, -.004, h);
    c = mix(c, c * .22 + vec3(.012, .017, .018) * (1. - .5 * smoothstep(0., -.6, h)), below);
    c += vec3(.12, .2, .2) * exp(-abs(h) * 260.) * .55;
    o = vec4(c, 1.);
}`;
const POINT = `#version 300 es
in vec3 star; in float mag; in vec3 tint; uniform vec2 slope; uniform vec3 right, up, ahead; uniform mat3 turn; uniform float scale, time; out vec4 light;
void main() {
    vec3 d = turn * star;
    float z = dot(d, ahead);
    gl_Position = z < .05 ? vec4(2., 2., 2., 1.) : vec4(dot(d, right) / slope.x, dot(d, up) / slope.y, 0., z);
    gl_PointSize = (2. + mag * mag * 7.) * scale;
    // (they twinkle most low down, through more air)
    float shake = 1. + .35 * exp(-abs(d.z) * 4.) * sin(time * (5. + 6. * fract(star.x * 91.)) + star.y * 400.);
    light = vec4(tint, (.3 + mag * mag * 1.5) * shake * (d.z < 0. ? .25 : 1.));
}`;
const DOT = `#version 300 es
precision highp float; in vec4 light; out vec4 o;
void main() { vec2 q = gl_PointCoord - .5; float a = exp(-dot(q, q) * 26.); o = vec4(light.rgb * light.a * a, 1.); }`;

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
    const p = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const s = gl.createShader(kind)!;
        gl.shaderSource(s, text);
        gl.compileShader(s);
        gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.error("the sky's shader:", gl.getProgramInfoLog(p));
        return null;
    }
    return p;
}

/** Gives a program its numbers, a few to each vertex. */
function feed(gl: WebGL2RenderingContext, p: WebGLProgram, name: string, size: number, data: Float32Array) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
}

/** The stars from the map's own list: 8 bytes each, its pixel on the map (x, y), its brightness and its colour. */
function readStars(bytes: Uint8Array) {
    const n = Math.floor(bytes.length / 8);
    const [star, mag, tint] = [new Float32Array(n * 3), new Float32Array(n), new Float32Array(n * 3)];
    for (let i = 0; i < n; i++) {
        const [x0, x1, y0, y1, m, r, g, b] = bytes.subarray(i * 8, i * 8 + 8);
        const ra = Math.PI - ((x0 + x1 * 256 + 0.5) / 8192) * Math.PI * 2;
        const dec = Math.PI / 2 - ((y0 + y1 * 256 + 0.5) / 4096) * Math.PI;
        star.set([Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)], i * 3);
        mag[i] = m / 255;
        tint.set([r / 255, g / 255, b / 255], i * 3);
    }
    return { n, star, mag, tint };
}

function loadMap(gl: WebGL2RenderingContext, ready: () => void) {
    const map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
    const im = new Image();
    im.onload = () => {
        if (gl.isContextLost()) return;
        gl.bindTexture(gl.TEXTURE_2D, map);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        ready();
    };
    im.src = "/arcade/sky.webp";
}

export type Seen = { basis: Basis; turn: Turn; slope: number; seconds: number };

/** Null where the browser can't draw it. `ready` is called as its pictures come in. */
export function makeSky(canvas: HTMLCanvasElement, ready: () => void) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    if (!gl) return null;
    const [sky, points] = [program(gl, PASS, SKY), program(gl, POINT, DOT)];
    if (!sky || !points) return null;
    const [whole, all] = [gl.createVertexArray(), gl.createVertexArray()];
    gl.bindVertexArray(whole);
    feed(gl, sky, "p", 2, new Float32Array([-1, -1, 3, -1, -1, 3]));
    let count = 0;
    void fetch("/arcade/stars.bin", { signal: AbortSignal.timeout(20_000) })
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((b) => {
            const s = readStars(new Uint8Array(b));
            gl.bindVertexArray(all);
            feed(gl, points, "star", 3, s.star);
            feed(gl, points, "mag", 1, s.mag);
            feed(gl, points, "tint", 3, s.tint);
            count = s.n;
            ready();
        })
        .catch(() => {}); // (the map alone has stars too, only softer)
    loadMap(gl, ready);
    gl.blendFunc(gl.ONE, gl.ONE);

    const aim = (p: WebGLProgram, { basis, turn, slope }: Seen, wide: number) => {
        gl.useProgram(p);
        const u = (n: string) => gl.getUniformLocation(p, n);
        gl.uniform2f(u("slope"), slope * wide, slope);
        for (const n of ["right", "up", "ahead"] as const) gl.uniform3f(u(n), ...basis[n]);
        gl.uniformMatrix3fv(u("turn"), true, turn.flat());
        return u;
    };
    return {
        paint(s: Seen) {
            const k = Math.min(window.devicePixelRatio || 1, 2);
            const [w, h] = [Math.round(canvas.clientWidth * k), Math.round(canvas.clientHeight * k)];
            if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
            gl.viewport(0, 0, w, h);
            gl.disable(gl.BLEND);
            aim(sky, s, w / h);
            gl.bindVertexArray(whole);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.enable(gl.BLEND);
            const u = aim(points, s, w / h);
            gl.uniform1f(u("scale"), k);
            gl.uniform1f(u("time"), s.seconds);
            gl.bindVertexArray(all);
            if (count) gl.drawArrays(gl.POINTS, 0, count);
        },
        dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
    };
}
