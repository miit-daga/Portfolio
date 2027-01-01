// The star, painted on a canvas (star.tsx): its surface boiling slowly, its edge darker,
// as a ball of gas's is, its corona, and how one ends and the next begins.

const VERTEX = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, at; uniform float time, radius, failing, nova, birth, violent; uniform vec3 glow, after; uniform sampler2D map;
out vec4 o;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float clouds(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.07 + 3.1; a *= .5; } return s; }

// (the map's edges meet: of two ways to count round it, the one without the jump there)
vec2 round_(vec3 n) { float l = atan(n.x, n.z) / 6.2831853; float a = fract(l), b = fract(l + .5) - .5; return vec2(fwidth(a) <= fwidth(b) + 1e-4 ? a : b, .5 - asin(clamp(n.y, -1., 1.)) / 3.14159265); }

vec3 surface(vec2 q, float r, vec3 tint) {
    vec3 n = vec3(q, sqrt(max(0., r * r - dot(q, q)))) / r;
    float c = cos(time * .03), s = sin(time * .03);
    vec3 m = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
    // the Sun's own face, stirred: carried along by slow currents, one copy fading into the
    // next before it's drawn out too far
    vec3 k = m * 4. + 30.;
    vec3 flow = vec3(noise(k), noise(k + 19.), noise(k + 41.)) - .5;
    float face = 0.;
    for (int i = 0; i < 2; i++) {
        float t = fract(time * .045 + float(i) * .5);
        face += texture(map, round_(normalize(m + flow * (t - .5) * .34))).g * (1. - abs(2. * t - 1.));
    }
    float boil = noise(m * 46. + 60. + vec3(0., time * .5, 0.)) - .5;
    float hot = clamp((face + boil * .09 - .2) / .72, 0., 1.);
    float edge = pow(max(n.z, 0.), .55);
    vec3 deep = pow(tint, vec3(1.45)) * vec3(.62, .5, .46), high = tint * 2.5 + vec3(.7, .6, .48) * pow(hot, 3.);
    return mix(deep, high, pow(hot, 1.15)) * (.42 + .78 * edge);
}

void main() {
    vec2 q = (gl_FragCoord.xy - at) / size.y;
    float d = length(q), a = atan(q.y, q.x);
    float beat = 1. - failing * .2 * smoothstep(.45, .8, noise(vec3(time * 1.7, 0., 0.)));
    vec3 tint = mix(glow, vec3(1., .17, .035), failing * .8);
    float r = radius * (1. + failing * .22) * birth * (1. - smoothstep(0., .13, nova));
    vec3 c = vec3(0.);
    if (r > .002) {
        float soft = 1.5 / size.y;
        float body = 1. - smoothstep(r - soft, r + soft, d);
        if (body > 0.) c += surface(q, r, tint) * body * 1.15 * beat;
        // the corona, in streams, and the glow it all gives
        float out_ = max(0., d - r) / r;
        float stream = .55 + .9 * clouds(vec3(cos(a) * 2.4, sin(a) * 2.4, time * .05) + vec3(0., 0., d * 2.)) ;
        c += tint * (1. - body) * beat * (exp(-out_ * 7.5) * .55 * stream + exp(-out_ * 2.1) * .13 * stream + .008 / (.05 + out_ * out_ * 1.6));
    }
    // coming together out of dust
    if (birth < 1. && nova <= 0.) {
        float in_ = mix(.75, radius, birth), swirl = clouds(vec3(cos(a + d * 6. - time * .5) * 2., sin(a + d * 6. - time * .5) * 2., d * 7. - time * .4));
        c += mix(vec3(.5, .24, .14), tint, birth) * swirl * swirl * exp(-pow((d - in_ * .7) / .17, 2.)) * (1. - birth) * 1.3;
        c += tint * exp(-d * d * 260.) * smoothstep(.55, .8, birth) * (1. - birth) * 6.;
    }
    // going out: a flash, and what it was, blown away
    if (nova > 0.) {
        float t = max(0., nova - .13) / .87;
        c += vec3(1., .97, .92) * exp(-d * mix(3., 14., t)) * smoothstep(.1, .14, nova) * exp(-t * 9.) * mix(1.1, 7., violent);
        float shell = .95 * pow(t, .55) * mix(.55, 1.1, violent), wide = .035 + .12 * t;
        float torn = clouds(vec3(cos(a) * 3., sin(a) * 3., 2. + d * 5. - t * 2.));
        float s = exp(-pow((d - shell * (.78 + .44 * torn)) / wide, 2.)) * pow(torn * 1.5, 3.);
        vec3 gas = mix(mix(vec3(.25, .75, 1.), vec3(1., .3, .35), smoothstep(.35, .7, torn)), vec3(1., .75, .4), .25);
        c += gas * s * (1. - t) * smoothstep(.13, .2, nova) * 2.4;
        c += after * (exp(-d * 190.) * 3. + exp(-d * 34.) * .35) * smoothstep(.3, .6, nova) * (1. - smoothstep(.93, 1., nova));
    }
    // (bright as it gets, it keeps its colour, and only the very brightest goes white)
    float top = max(c.r, max(c.g, c.b)) + 1e-5;
    c = c / top * (1. - exp(-top * 1.45));
    c = mix(c, vec3(max(c.r, max(c.g, c.b))), smoothstep(1.6, 5., top) * .85);
    c = pow(c, vec3(1. / 2.1));
    o = vec4(c, max(c.r, max(c.g, c.b)));
}`;

export type Look = {
    /** its middle, across and up, 0 to 1; its radius as a share of the height */
    x: number;
    y: number;
    radius: number;
    glow: [number, number, number];
    failing: number;
    /** 0 to 1 as it comes together; 0 none and then to 1 as it ends */
    birth: number;
    nova: number;
    /** 0 a quiet end, 1 a supernova; and the colour of what's left */
    violent: number;
    after: [number, number, number];
};

/** The Sun's face (Solar System Scope, after NASA's), on a texture; grey till it's in. */
function faceOfTheSun(gl: WebGL2RenderingContext, came?: () => void) {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([165, 165, 165]));
    const im = new Image();
    im.onload = () => {
        if (gl.isContextLost()) return;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        came?.();
    };
    im.src = "/arcade/planet-sun.webp";
}

/** Null where the browser can't draw it. */
export function makePainter(canvas: HTMLCanvasElement, came?: () => void) {
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" });
    if (!gl) return null;
    const p = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
        const s = gl.createShader(kind)!;
        gl.shaderSource(s, text);
        gl.compileShader(s);
        gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.error("the star's shader:", gl.getProgramInfoLog(p));
        return null;
    }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const place = gl.getAttribLocation(p, "p");
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
    faceOfTheSun(gl, came);
    const where = new Map<string, WebGLUniformLocation | null>();
    const u = (n: string) => {
        if (!where.has(n)) where.set(n, gl.getUniformLocation(p, n));
        return where.get(n)!;
    };
    return {
        paint(l: Look, seconds: number) {
            // (its boil is soft: no more pixels than that needs)
            const k = Math.min(window.devicePixelRatio || 1, 1.25, 1500 / canvas.clientWidth);
            const [w, h] = [Math.round(canvas.clientWidth * k), Math.round(canvas.clientHeight * k)];
            if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
            gl.viewport(0, 0, w, h);
            gl.uniform2f(u("size"), w, h);
            gl.uniform2f(u("at"), l.x * w, l.y * h);
            for (const [n, v] of [["time", seconds], ["radius", l.radius], ["failing", l.failing], ["nova", l.nova], ["birth", l.birth], ["violent", l.violent]] as const) gl.uniform1f(u(n), v);
            gl.uniform3f(u("glow"), ...l.glow);
            gl.uniform3f(u("after"), ...l.after);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
    };
}
