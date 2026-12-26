import { coveredAt, type Of } from "@/lib/eclipse-view";

// The Sun with the Moon in front of it (WebGL), two ways: through eclipse glasses, and, when
// it's total and they can come off, as it looks to the eye, with the corona NASA
// photographed in 2017; or the ground under a tree, where every gap between the leaves
// throws a picture of the Sun, and so in an eclipse, a crescent. And the Moon, going into
// the Earth's shadow, lit in there only by what has come through the Earth's air.

const VERTEX = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, at, moon; uniform float unit, m, left, whole, tree, time, night, soft, tilt; uniform sampler2D corona, ground, face, seas;
out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
/** A few stars, strewn: one to a square of the sky at most, anywhere in it. */
vec3 stars(vec2 q) {
    vec2 cell = floor(q); float who = hash(cell + 3.7);
    vec2 p = fract(q) - vec2(.12 + .76 * hash(cell + 11.3), .12 + .76 * hash(cell + 27.9));
    return step(.62, who) * exp(-dot(p, p) * 5400. / (1. + 6. * pow(fract(who * 57.), 3.))) * (.3 + .7 * fract(who * 31.)) * mix(vec3(1., .88, .75), vec3(.8, .9, 1.), fract(who * 17.));
}
/** The Moon's edge isn't smooth: its mountains and valleys, a little more than they are. */
float limb(vec2 q) { float a = atan(q.y, q.x) * 7.; return m * (1. + .0055 * (noise(vec2(a, 1.)) + .6 * noise(vec2(a * 3.1, 7.)) - .8)); }

vec3 glasses(vec2 q) {
    float d = length(q), px = 1.5 / unit;
    float disc = 1. - smoothstep(1. - px, 1. + px, d);
    float out_ = smoothstep(-px, px, length(q - moon) - limb(q - moon));
    float edge = sqrt(max(0., 1. - d * d));
    vec3 c = vec3(1., .3, .035) * (.42 + .72 * edge) * (.86 + .28 * texture(face, q * .46 + .5).r);
    float glow = exp(-max(0., d - 1.) * 5.) * .1 * left;
    return c * disc * out_ + vec3(1., .4, .08) * glow * out_;
}

vec3 bare(vec2 q) {
    // totality: the corona, the last bead of sunlight, and a sky like deep dusk with light all round its foot
    float r = length(q - moon), px = 1.5 / unit;
    vec2 k = (q - moon) / m * .5 * .4508;
    vec3 ring = texture(corona, vec2(.5 + k.x, .5 - k.y)).rgb;
    ring *= smoothstep(.5, .36, length(k)) ;
    vec3 c = vec3(.012, .02, .045) + pow(ring, vec3(1.7)) * vec3(.93, .97, 1.) * .95;
    // the brightest stars, out at midday
    c += stars(q * 2.6 + 40.) * 1.4;
    float dark = 1. - smoothstep(-px, px, r - limb(q - moon));
    c = mix(c, vec3(.003, .004, .007) + .004 * texture(face, (q - moon) / m * .46 + .5).ggg, dark);
    return c;
}

/** Sunlight that gets past: what's left of the disc, so bright it spreads. */
vec3 burst(vec2 q) {
    if (left <= 0.) return vec3(0.);
    vec2 way = -moon / max(length(moon), 1e-4); vec2 from = way * (1. - min(left * 1.2, .5));
    float d = length(q - from), a = atan(q.y - from.y, q.x - from.x);
    float power = min(2.2, pow(left * 900., .45));
    float rays = .7 + .3 * pow(noise(vec2(a * 9., 3.)), 2.) + .25 * pow(abs(cos(a * 3.)), 40.);
    return vec3(1., .97, .92) * power * (exp(-d * d * 60.) * 3. + rays * .05 / (d * d * 1.3 + .02));
}

/** How bright a picture of the Sun, thrown by one gap, is here: a disc with the Moon's bite out of it, upside down, and soft by the size of the gap. */
float thrown(vec2 q, float soft) {
    float disc = 1. - smoothstep(1. - soft, 1. + soft, length(q));
    return disc * smoothstep(-soft, soft, length(q + moon) - m);
}
vec3 under(vec2 px) {
    vec2 q = px / size.y;
    vec3 stone = pow(texture(ground, q * 1.25 + .1).rgb, vec3(2.2));
    float light = 0.;
    for (int layer = 0; layer < 3; layer++) {
        float l = float(layer), big = mix(.062, .1, l / 2.);
        vec2 g = q / (big * 1.75) + l * 17.3; vec2 i = floor(g);
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
            vec2 cell = i + vec2(x, y); float who = hash(cell + l * 31.);
            if (who < .66) continue;
            vec2 sway = .1 * vec2(sin(time * (.5 + who) + who * 40.), cos(time * (.4 + who * .7) + who * 70.));
            vec2 mid = cell + .5 + .75 * (vec2(hash(cell + 5.1), hash(cell + 9.7)) - .5) + sway;
            light += thrown((g - mid) * 1.75, .05 + .16 * hash(cell + 2.2)) * (.35 + .65 * hash(cell + 13.)) * smoothstep(.0, .5, noise(cell * .7 + time * .05) + .22);
        }
    }
    float day = .16 + .84 * left;
    vec3 shade = vec3(.36, .46, .62) * .2 * (.25 + .75 * day);
    vec3 sun = vec3(1., .9, .74) * light * 1.55 * mix(.7, 1., left);
    return stone * (shade + sun) * 2.1;
}

/** The Moon at night, moon being where the middle of the Earth's shadow is. */
vec3 shadowed(vec2 q) {
    float d = length(q), px = 1.5 / unit;
    float dark = 1. - left, late = smoothstep(.82, 1., dark);
    // the sky fills with stars as its light goes
    vec3 c = vec3(.004, .006, .014) + stars(q * 3.1 + 80.) * (.12 + 1.5 * late);
    c += vec3(.75, .8, .9) * exp(-max(0., d - 1.) * 4.) * .1 * left;
    if (d < 1. + px) {
        vec3 n = vec3(q, sqrt(max(0., 1. - d * d)));
        n.xy = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * n.xy;
        vec3 rock = pow(texture(seas, vec2(.5 + atan(n.x, n.z) / 6.2831853, .5 - asin(clamp(n.y, -1., 1.)) / 3.14159265)).rgb, vec3(2.2)) * 2.1;
        float s = length(q - moon) / m;
        // how much of the Sun can be seen from there: none in the core, more and more across the soft edge
        float sunny = smoothstep(1. - .03, soft / m, s); sunny = sunny * sunny * .35 + sunny * .65;
        vec3 air = mix(vec3(.34, .045, .012), vec3(1., .3, .085), pow(min(s, 1.), 2.6));
        air = mix(air, vec3(.5, .62, .75), smoothstep(.93, 1.02, s) * .55) * (1. - smoothstep(1., 1.16, s));
        // the eye opens wider, the less there is
        vec3 lit = rock * (vec3(1., .98, .94) * sunny * 1.5 + air * mix(.05, .85, late * late));
        c = mix(c, lit, 1. - smoothstep(1. - px, 1. + px, d));
    }
    return c;
}

void main() {
    vec2 q = (gl_FragCoord.xy - at) / unit;
    vec3 seen = mix(glasses(q), bare(q) + burst(q), whole);
    vec3 c = night > .5 ? shadowed(q) : tree > 0. ? mix(seen, under(gl_FragCoord.xy), tree) : seen;
    // the horizon's own dusk, all the way round, in the last minutes
    c += (1. - night) * (1. - tree) * whole * vec3(.5, .2, .07) * pow(clamp(1. - gl_FragCoord.y / size.y * 2.4, 0., 1.), 2.) * .9;
    c = 1. - exp(-c * 1.5);
    o = vec4(pow(c, vec3(1. / 2.2)) + (hash(gl_FragCoord.xy + fract(time)) - .5) / 220., 1.);
}`;

const PHOTOS = [["corona", "/eclipse/corona.webp"], ["ground", "/eclipse/ground.webp"], ["face", "/arcade/planet-sun.jpg"], ["seas", "/arcade/planet-moon.jpg"]] as const;

function program(gl: WebGL2RenderingContext) {
    const p = gl.createProgram() as WebGLProgram | null;
    if (!p) return null;
    for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
        const s = gl.createShader(kind);
        if (!s) return null;
        gl.shaderSource(s, text);
        gl.compileShader(s);
        gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.error("the eclipse's shader:", gl.getProgramInfoLog(p), gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join(""));
        return null;
    }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const place = gl.getAttribLocation(p, "p");
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
    return p;
}

function photo(gl: WebGL2RenderingContext, unit: number, src: string, repeat: boolean) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
    const im = new Image();
    im.onload = () => {
        if (gl.isContextLost()) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, what, how);
    };
    im.src = src;
}

/** The Moon against the Sun; `whole`: how far the glasses are off, 0 to 1; `tree`: how far it's looked for on the ground instead. */
export type Look = { of: Of; x: number; y: number; m: number; /** the soft edge of the Earth's shadow, and how the Moon is turned */ soft: number; tilt: number; whole: number; tree: number; seconds: number };

/** Null where the browser can't draw it. */
export function makeSun(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    const p = gl && program(gl);
    if (!gl || !p) return null;
    PHOTOS.forEach(([name, src], i) => {
        photo(gl, i, src, name === "ground");
        gl.uniform1i(gl.getUniformLocation(p, name), i);
    });
    const where = Object.fromEntries(["size", "at", "moon", "unit", "m", "left", "whole", "tree", "time", "night", "soft", "tilt"].map((n) => [n, gl.getUniformLocation(p, n)]));
    return {
        paint({ of, x, y, m, soft, tilt, whole, tree, seconds }: Look) {
            const [cw, ch] = [canvas.clientWidth, canvas.clientHeight];
            const k = Math.min(window.devicePixelRatio || 1, 2, 2000 / cw);
            const [w, h] = [Math.round(cw * k), Math.round(ch * k)];
            if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
            gl.viewport(0, 0, w, h);
            const wide = cw >= 1024;
            gl.uniform2f(where.size, w, h);
            gl.uniform2f(where.at, w * (wide ? 0.66 : 0.5), h * (wide ? 0.55 : 0.33));
            gl.uniform2f(where.moon, x, y);
            const unit = Math.min(w * (wide ? 0.17 : 0.27), h * (wide ? 0.25 : 0.15));
            for (const [n, v] of [["unit", unit], ["m", m], ["left", 1 - coveredAt({ x, y, m })], ["whole", whole], ["tree", tree], ["time", seconds % 3600], ["night", of === "moon" ? 1 : 0], ["soft", soft], ["tilt", tilt]] as const) gl.uniform1f(where[n], v);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
    };
}
