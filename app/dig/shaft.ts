import { THROUGH, below, conditions, kmAt, type Stop } from "@/lib/dig";

// The shaft, looking down it (WebGL): walls of real rock, photographed (Poly Haven, CC0),
// lit by a lamp from above and, where it's hot enough, by their own glow, the colour rock
// or iron of that heat gives off; then liquid iron, solid iron, and all of it again. What's
// at every depth is written on a strip (`strip`), which the shader reads down the shaft.

const VERTEX = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, at, torch; uniform float u, last, time, day; uniform sampler2D strip, soil, strata, stone, mantle, high, high2;
out vec4 o;
const float LONG = 9.; // how much shaft there is between two stops, its own half width being 1
const float FAR = 30.;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float clouds(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
vec4 row(float at, float n) { return texture(strip, vec2((at / last) * (511. / 512.) + .5 / 512., (n + .5) / 3.)); }

vec2 wasDx, wasDy; // how the wall's place changes from dot to dot
vec4 look(sampler2D m, vec2 q) { return textureGrad(m, q, wasDx, wasDy); }
/** The rock at a place on the wall, and how far it stands out. */
vec4 rock(vec2 q, vec4 k) {
    vec3 c = vec3(0.); float h = 0.;
    vec3 a = look(high, q).rgb;
    if (k.x > .003) { c += k.x * look(soil, q).rgb; h += k.x * a.r; }
    if (k.y > .003) { c += k.y * look(strata, q.yx).rgb; h += k.y * look(high, q.yx).g; }
    if (k.z > .003) { c += k.z * look(stone, q).rgb; h += k.z * a.b; }
    if (k.w > .003) { c += k.w * look(mantle, q).rgb; h += k.w * look(high2, q).r; }
    return vec4(pow(c, vec3(2.2)), h);
}

vec3 sky(vec2 q) {
    float d = length(q);
    vec3 blue = mix(vec3(.16, .36, .78), vec3(.5, .68, .92), smoothstep(0., 1.2, d));
    vec3 night = vec3(.006, .009, .02);
    vec2 g = q * 70.; vec2 cell = floor(g); float r = hash(vec3(cell, 3.));
    night += step(.965, r) * exp(-dot(fract(g) - .5, fract(g) - .5) * 60.) * (.4 + 1.6 * fract(r * 91.)) * vec3(.9, .95, 1.);
    float cloud = smoothstep(.5, .8, clouds(vec3(q * 2.2 + 4., time * .02)));
    return mix(night, mix(blue, vec3(.95), cloud * .7), day);
}

void main() {
    vec2 q = (gl_FragCoord.xy - at) / size.y * 2.;
    float d = length(q) + 1e-4; vec2 way = q / d;
    // the way down isn't quite straight or round
    float z = 1.15 / d;
    float rough = 1. + .16 * (noise(vec3(way * 1.6, (u * LONG + z) * .42)) - .5) + .05 * (noise(vec3(way * 5., (u * LONG + z) * 1.3)) - .5);
    z *= rough;
    // over the ground, before going in: the hole is only so wide
    float up = max(0., -u) * LONG;
    bool ground = up > 0. && z < up;
    float here = u + z / LONG;
    float near = smoothstep(FAR * .95, FAR * .55, (last - u) * LONG);
    if (here >= last && near >= 1.) { o = vec4(pow(1. - exp(-sky(q) * 1.6), vec3(1. / 2.2)), 1.); return; }
    float seen = min(here, u + FAR / LONG);
    seen = min(seen, last);
    vec4 heat = row(seen, 0.), kinds = row(seen, 1.), other = row(seen, 2.);
    float a = atan(way.y, way.x) / 6.2831853;
    float a1 = fract(a), a2 = fract(a + .5) - .5;
    vec2 wall = vec2(a * 3., (u * LONG + z) * .4775);
    vec2 w1 = vec2(a1 * 3., wall.y), w2 = vec2(a2 * 3., wall.y);
    vec2 dx1 = dFdx(w1), dx2 = dFdx(w2), dy1 = dFdy(w1), dy2 = dFdy(w2);
    wasDx = dot(dx1, dx1) < dot(dx2, dx2) ? dx1 : dx2;
    wasDy = dot(dy1, dy1) < dot(dy2, dy2) ? dy1 : dy2;
    if (ground) { wall = q * up / 1.15 / 2.1; wasDx = dFdx(wall); wasDy = dFdy(wall); kinds = vec4(1., 0., 0., 0.); heat = vec4(0.); other = vec4(0.); }
    float solid = dot(kinds, vec4(1.));
    float deep = ground ? up : z;
    vec3 c = vec3(0.);
    if (solid > .003) {
        // (what stands out is nearer)
        vec4 r = rock(wall, kinds);
        vec2 on = wall + (ground ? vec2(0.) : vec2(0., (r.w - .5) * .035));
        r = rock(on, kinds);
        float e = .012;
        float lower = rock(on + vec2(0., e), kinds).w, side = rock(on + vec2(e, 0.), kinds).w;
        float slope = (r.w - lower) * 3.2, across = (r.w - side) * 3.2;
        float lamp = clamp(.72 + slope + across * .5, 0., 2.2) * 5.2 / (1. + deep * deep * .5);
        c += r.rgb * lamp * mix(1., .55, heat.a);
        // the lamp in the visitor's hand: what faces it shines, what doesn't throws a shadow
        vec2 to = torch - q; float off = length(to); to /= off + .12;
        float facing = clamp(.55 + 2.6 * (across * dot(to, vec2(-way.y, way.x)) - slope * dot(to, way)), 0., 3.);
        float beam = (exp(-off * off * 5.5) + .35 * exp(-off * off * 1.4)) * (ground ? .5 : 1.) / (1. + deep * .16);
        c += r.rgb * vec3(1., .93, .8) * beam * facing * 7. * mix(1., .35, heat.a);
        // gold, in veins, about as deep as people have dug for it
        if (other.w > .01 && kinds.z > .4) {
            vec3 g = vec3(way * 1.9, (u * LONG + z) * .62);
            float vein = smoothstep(.86, .97, 1. - abs(2. * clouds(g * 1.5 + 2.) - .95)) * smoothstep(.42, .62, noise(g * 1.1 + 40.));
            float grit = .45 + .75 * noise(vec3(wall * 90., 1.));
            c = mix(c, vec3(1., .5, .07) * (lamp * .22 + beam * (facing * 2.6 + 7. * pow(grit, 6.))) * grit, vein * other.w * kinds.z);
        }
        // and diamonds: nothing to see, until the light's on one
        if (other.w > .01 && kinds.w > .4) {
            vec2 g = wall * vec2(6., 6.), cell = floor(g); cell.x = mod(cell.x, 18.);
            float who = hash(vec3(cell, 7.));
            if (who > .8) {
                vec2 p = fract(g) - .5 - .5 * (vec2(hash(vec3(cell, 11.)), hash(vec3(cell, 13.))) - .5);
                float big = .05 + .09 * fract(who * 57.);
                float cut = abs(p.x) + abs(p.y) * .8;
                float gem = smoothstep(big, big * .6, cut);
                float face = floor(atan(p.y, p.x) * 1.9 + who * 9.) + step(big * .45, cut) * 3. + who * 90.;
                float flash = pow(.5 + .5 * sin(dot(torch, vec2(19., 23.)) + face * 2.1 + time * .7), 5.);
                c = mix(c, c * .75 + vec3(.75, .9, 1.) * beam * (.25 + 10. * flash), gem * other.w * smoothstep(.02, .25, beam));
                c += vec3(.8, .92, 1.) * beam * flash * other.w * .035 / (cut * cut * 9. + .012) * step(cut, .45) * smoothstep(.45, .1, cut);
            }
        }
        // its own light, from all of it, more where it's cracked and the heat gets out
        vec3 m = vec3(way * 1.5, (u * LONG + z) * .5);
        float split = pow(1. - abs(2. * clouds(m * 1.7 + 5.) - .95), 12.) + .5 * pow(1. - abs(2. * clouds(m * 4.1) - .95), 16.);
        float relief = clamp(.8 + slope * 1.1 + across * .6 - (r.w - .5) * .7, .25, 1.6);
        c += heat.rgb * solid * (relief * (.42 + .4 * heat.a) + split * 2.6) * (.35 + .65 * smoothstep(.0, 1.6, clouds(m * .8) * 2.4));
        // and what comes up from the hotter rock under it
        c += r.rgb * row(min(seen + .5, last), 0.).rgb * clamp(.5 - slope, 0., 1.5) * .8;
    }
    if (other.x > .003) {
        // liquid iron: skins of cooler, darker metal, parting as it turns over
        vec3 m = vec3(way * 1.7, (u * LONG + z) * .55);
        vec3 bend = vec3(clouds(m + time * .05), clouds(m + 9. - time * .04), 0.);
        float skin = clouds(m * 1.6 + bend * 2.4 + vec3(0., 0., time * .07));
        float gap = pow(1. - abs(2. * skin - .95), 7.);
        float shine = pow(clouds(m * 3.1 + bend * 3.), 3.);
        c += other.x * heat.rgb * 1.9 * (.1 + .8 * skin * skin + 2.4 * gap + shine);
    }
    if (other.y > .003) {
        // solid iron, in crystals
        vec3 m = vec3(way * 2.6, (u * LONG + z) * .7); vec3 i = floor(m), f = fract(m);
        float n1 = 9., n2 = 9.; float who = 0.;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int k = -1; k <= 1; k++) {
            vec3 g = vec3(x, y, k), s = g + vec3(hash(i + g), hash(i + g + 31.), hash(i + g + 57.)) - f; float l = dot(s, s);
            if (l < n1) { n2 = n1; n1 = l; who = hash(i + g + 83.); } else if (l < n2) n2 = l;
        }
        float edge = 1. - smoothstep(0., .09, sqrt(n2) - sqrt(n1));
        float grain = noise(vec3(way * 60. * (.3 + who), (u * LONG + z) * 3. + who * 40.));
        c += other.y * heat.rgb * 2.1 * (.2 + .75 * who * who + .16 * grain + edge * 1.6);
    }
    if (other.z > .003) {
        // the sea from below: light only at the very top
        float left = (last - seen);
        vec3 m = vec3(way * 1.4, (u * LONG + z) * .3 - time * .06);
        float murk = clouds(m + 3.);
        vec3 water = mix(vec3(.002, .008, .018), vec3(.03, .3, .46) * (.35 + .65 * day), smoothstep(.55, .0, left));
        c += other.z * water * (.55 + .9 * murk);
    }
    // the far end: what there is to see of it is its own light
    float dim = ground ? 0. : smoothstep(4., FAR, z);
    vec3 end = row(min(u + FAR / LONG, last), 0.).rgb * (1. + .9 * row(min(u + FAR / LONG, last), 0.).a);
    c = mix(c, end, dim * (1. - other.z));
    // daylight, near the ground
    float open = ground ? 1. : exp(-max(0., here) * 3.4);
    if (solid > .003) c += rock(wall, kinds).rgb * open * (ground ? 2.6 : 1.1) * (ground ? smoothstep(0., .1, up / z - 1.) * .6 + .4 : 1.);
    c = 1. - exp(-c * 1.25);
    c *= 1. - .22 * smoothstep(.9, 2.2, d);
    o = vec4(pow(c, vec3(1. / 2.2)) + (hash(vec3(gl_FragCoord.xy, fract(time))) - .5) / 200., 1.);
}`;

const N = 512; // places on the strip
const ROWS = 3;

/** The light something gives off at a heat, as an eye used to it might see it; black under about 550 °C. */
export function glowOf(celsius: number): [r: number, g: number, b: number, hot: number] {
    const t = Math.max(0, (celsius - 520) / 1000);
    const hot = Math.min(1, t / 3.4);
    const bright = Math.min(1.25, t ** 1.25 * 1.15);
    return [bright, bright * (0.05 + 0.34 * hot ** 0.9 + 0.17 * hot * hot), bright * (0.004 + 0.2 * hot ** 2.6), hot];
}

const ease = (from: number, to: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
};
/** What's at a depth: the four rocks, then liquid iron, solid iron and water; they add up to 1. */
function kindsAt(km: number, sea: boolean): number[] {
    const down = below(km);
    const far = km > THROUGH / 2;
    if (sea && far && down < 3.7) return [0, 0, 0, 0, 0, 0, 1];
    const past = (at: number, give: number) => ease(at * (1 - give), at * (1 + give), down);
    const marks = [far && sea ? 1 : past(0.06, 0.6), far && sea ? 1 : past(2.8, 0.25), past(far && sea ? 12 : 40, 0.12), past(2891, 0.006), past(5150, 0.004)];
    const [strata, stone, mantle, iron, core] = marks;
    return [1 - strata, strata * (1 - stone), stone * (1 - mantle), mantle * (1 - iron), iron * (1 - core), core, 0];
}

function writeStrip(stops: Stop[], sea: boolean) {
    const px = new Uint8Array(N * ROWS * 4);
    for (let i = 0; i < N; i++) {
        const km = kmAt(stops, (i / (N - 1)) * (stops.length - 1));
        const kinds = kindsAt(km, sea);
        const put = (row: number, all: number[]) => all.forEach((v, c) => (px[(row * N + i) * 4 + c] = Math.round(Math.min(1, v) * 255)));
        const [r, g, b, hot] = glowOf(conditions(km).celsius);
        // (nothing glows in the sea)
        put(0, kinds[6] ? [0, 0, 0, 0] : [r * 0.8, g * 0.8, b * 0.8, hot]);
        put(1, kinds.slice(0, 4));
        const down = below(km);
        // (gold near the deepest mine; diamonds where they grow)
        const found = km > THROUGH / 2 ? 0 : Math.max(ease(2.3, 3.2, down) * (1 - ease(6, 9, down)), ease(70, 120, down) * (1 - ease(230, 330, down)));
        put(2, [...kinds.slice(4), found]);
    }
    return px;
}

const PHOTOS: [name: string, file: string, grey: number][] = [["soil", "soil", 90], ["strata", "strata", 90], ["stone", "stone", 70], ["mantle", "mantle", 40], ["high", "heights-a", 128], ["high2", "heights-b", 128]];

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
        console.error("the shaft's shader:", gl.getProgramInfoLog(p));
        return null;
    }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(p, "p"), 2, gl.FLOAT, false, 0, 0);
    return p;
}

/** A photo on a texture, plain grey till it's in. */
function photo(gl: WebGL2RenderingContext, unit: number, file: string, grey: number, onCome: () => void) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([grey, grey, grey]));
    const im = new Image();
    im.onload = () => {
        if (gl.isContextLost()) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
        if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        onCome();
    };
    im.src = `/dig/${file}.webp`;
}

export type Seen = { u: number; seconds: number; /** where the lamp is held, in the page's own pixels */ lamp: { x: number; y: number }; /** 1 by day on the far side, 0 by night */ day: number };

/** Null where the browser can't draw it. */
export function makeShaft(canvas: HTMLCanvasElement, onCome: () => void) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    const p = gl && program(gl);
    if (!gl || !p) return null;
    PHOTOS.forEach(([name, file, grey], i) => {
        photo(gl, i + 1, file, grey, onCome);
        gl.uniform1i(gl.getUniformLocation(p, name), i + 1);
    });
    const strip = gl.createTexture();
    gl.uniform1i(gl.getUniformLocation(p, "strip"), 0);
    const where = Object.fromEntries(["size", "at", "torch", "u", "last", "time", "day"].map((n) => [n, gl.getUniformLocation(p, n)]));
    let last = 1;
    return {
        /** The way that's gone: what's passed on it. */
        lay(stops: Stop[], sea: boolean) {
            last = stops.length - 1;
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, strip);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, writeStrip(stops, sea));
            for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, what, how);
        },
        paint({ u, seconds, day, lamp }: Seen) {
            const [cw, ch] = [canvas.clientWidth, canvas.clientHeight];
            const k = Math.min(window.devicePixelRatio || 1, 1.5, 1700 / cw);
            const [w, h] = [Math.round(cw * k), Math.round(ch * k)];
            if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
            gl.viewport(0, 0, w, h);
            // (the words have the left of a wide screen, and the foot of a narrow one)
            const wide = cw >= 1024;
            gl.uniform2f(where.size, w, h);
            const [x, y] = [wide ? 0.6 : 0.5, wide ? 0.5 : 0.62];
            gl.uniform2f(where.at, w * x, h * y);
            gl.uniform2f(where.torch, ((lamp.x - cw * x) / ch) * 2, ((ch * (1 - y) - lamp.y) / ch) * 2);
            for (const [n, v] of [["u", u], ["last", last], ["time", seconds % 3600], ["day", day]] as const) gl.uniform1f(where[n], v);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
    };
}
