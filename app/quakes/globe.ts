import { photo, program } from "@/app/eclipse/gl";
import { arrowTo, eyeOver } from "@/lib/globe-view";

// The Earth at night, and an earthquake's two waves going out over it (WebGL).

const RAD = Math.PI / 180;
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, at; uniform float r, push, shake, power; uniform vec3 right, up, out_, from; uniform sampler2D land, lights;
out vec4 o;
const float PI = 3.14159265;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/** The ground lifted by a wave whose front is so far on: sharp in front, trailing behind. */
float swell(float gone, float front, float tail) { float d = front - gone; return d < 0. ? exp(d * 60.) : exp(-d / tail) * (.55 + .45 * cos(d * 46.)); }
void main() {
    vec2 q = (gl_FragCoord.xy - at) / r; float d = length(q);
    vec2 g = floor(gl_FragCoord.xy / (r * .012)), f = fract(gl_FragCoord.xy / (r * .012)) - .5;
    vec3 c = vec3(.002, .002, .004) + step(.9965, hash(g)) * exp(-dot(f, f) * 26.) * (.2 + .7 * hash(g + 7.));
    if (d < 1.) {
        vec3 n = right * q.x + up * q.y + out_ * sqrt(max(0., 1. - d * d));
        vec2 uv = vec2(.5 + atan(n.y, n.x) / (2. * PI), .5 - asin(clamp(n.z, -1., 1.)) / PI);
        vec3 t = pow(textureLod(land, uv, 0.).rgb, vec3(2.2));
        float grey = dot(t, vec3(.3, .55, .15));
        bool sea = t.b > t.r * 1.35 && grey < .12;
        float round_ = .35 + .65 * sqrt(max(0., 1. - d * d));
        c = (sea ? vec3(.007, .012, .024) + t * .12 : vec3(.05, .043, .04) + vec3(grey) * vec3(.3, .25, .22)) * round_ * 1.5;
        c += pow(textureLod(lights, uv, 0.).r, 1.8) * vec3(1., .66, .34) * .5;
        if (power > 0.) {
            float gone = acos(clamp(dot(n, from), -1., 1.));
            float p = swell(gone, push, .07) * step(0., push) * smoothstep(PI, 2.6, push), s = swell(gone, shake, .16) * step(0., shake) * smoothstep(PI, 2.6, shake);
            c += (vec3(.75, .88, 1.) * p * .35 + vec3(1., .42, .12) * s * .8) * power * (.5 + .5 * round_);
        }
        c += vec3(.16, .2, .32) * pow(1. - sqrt(1. - d * d), 3.) * .8;
        c *= 1. - smoothstep(1. - 1.6 / r, 1., d);
    }
    c += vec3(.12, .16, .3) * exp(-max(0., d - 1.) * 34.) * smoothstep(1. - 1.6 / r, 1., d) * .35;
    c = 1. - exp(-c * 1.5);
    o = vec4(pow(c, vec3(1. / 2.2)) + (hash(gl_FragCoord.xy) - .5) / 220., 1.);
}`;

type Place = { lat: number; lon: number };
/** Where the globe is on the picture, in its own pixels. */
export function globeIn(w: number, h: number) {
    return w >= 1024 ? { x: w * 0.66, y: h * 0.5, r: Math.min(w * 0.3, h * 0.44) } : { x: w * 0.5, y: h * 0.5, r: Math.min(w * 0.44, h * 0.46) };
}
export type Waves = { from: Place; /** how far each has come, in degrees; less than nothing, it hasn't set off */ push: number; shake: number; power: number };

/** Null where the browser can't draw it. */
export function makeGlobe(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    const p = gl && program(gl, FRAGMENT, "the earthquakes' shader");
    if (!gl || !p) return null;
    let fresh = true;
    ([["land", "/eclipse/earth.webp"], ["lights", "/eclipse/lights.webp"]] as const).forEach(([name, src], i) => {
        photo(gl, i, src, { round: true, onCome: () => (fresh = true) });
        gl.uniform1i(gl.getUniformLocation(p, name), i);
    });
    const where = Object.fromEntries(["size", "at", "r", "right", "up", "out_", "from", "push", "shake", "power"].map((n) => [n, gl.getUniformLocation(p, n)]));
    return {
        /** whether a picture has come since it was last drawn */
        fresh: () => fresh,
        paint(over: Place, waves: Waves | null) {
            const [cw, ch, k] = [canvas.clientWidth, canvas.clientHeight, Math.min(window.devicePixelRatio || 1, 1.75)];
            const [w, h] = [Math.round(cw * k), Math.round(ch * k)];
            if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
            gl.viewport(0, 0, w, h);
            const { x, y, r } = globeIn(cw, ch);
            const eye = eyeOver(over);
            gl.uniform2f(where.size, w, h);
            gl.uniform2f(where.at, x * k, h - y * k);
            for (const [n, a] of [["right", eye.right], ["up", eye.up], ["out_", eye.out], ["from", arrowTo(waves?.from ?? over)]] as const) gl.uniform3f(where[n], ...a);
            for (const [n, v] of [["r", r * k], ["push", (waves?.push ?? -1) * RAD], ["shake", (waves?.shake ?? -1) * RAD], ["power", waves?.power ?? 0]] as const) gl.uniform1f(where[n], v);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            fresh = false;
        },
    };
}
