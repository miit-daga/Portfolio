/** The Earth with the Moon's shadow on it. */
export const SHADOW_GLSL = `#version 300 es
precision highp float;
uniform vec2 size, at; uniform float r; uniform vec3 right, up, out_, sun, moon; uniform sampler2D land, cloud, lights;
out vec4 o;
const float PI = 3.14159265;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/** How much of the Sun is hidden: d how far the Moon's middle is from its own, m the Moon's size, both in its half widths. */
float hidden(float d, float m) {
    if (d >= 1. + m) return 0.;
    if (d <= abs(m - 1.)) return min(1., m * m);
    float a = acos(clamp((d * d + 1. - m * m) / (2. * d), -1., 1.)), b = acos(clamp((d * d + m * m - 1.) / (2. * d * m), -1., 1.));
    return (a - sin(a) * cos(a) + m * m * (b - sin(b) * cos(b))) / PI;
}
/** A line where something is a whole number, as thin everywhere. */
float ring(float v) { float w = fwidth(v); return (1. - smoothstep(w * .6, w * 1.6, abs(fract(v + .5) - .5))) * step(w, .4); }

void main() {
    vec2 q = (gl_FragCoord.xy - at) / r;
    float d = length(q);
    vec2 g = floor(gl_FragCoord.xy / (r * .012)), f = fract(gl_FragCoord.xy / (r * .012)) - .5;
    vec3 c = vec3(.0004, .0006, .0014) + step(.9965, hash(g)) * exp(-dot(f, f) * 26.) * (.25 + hash(g + 7.));
    vec3 n = right * q.x + up * q.y + out_ * sqrt(max(0., 1. - d * d));
    float high = dot(n, sun);
    if (d < 1.) {
        vec2 uv = vec2(.5 + atan(n.y, n.x) / (2. * PI), .5 - asin(clamp(n.z, -1., 1.)) / PI);
        vec3 ground = pow(textureLod(land, uv, 0.).rgb, vec3(2.2)) * 1.5;
        float puff = pow(textureLod(cloud, uv, 0.).r, 1.5);
        vec3 lit = mix(ground, vec3(.95), puff * .8);
        // (the shadow is a little deeper than the light alone would have it, to be seen this small)
        // from this very spot, the Earth being a little flat: how the Moon lies against the Sun
        float e = 1. / sqrt(1. - .00669438 * n.z * n.z);
        vec3 to = moon - vec3(n.xy, n.z * .99330562) * e; float far = length(to);
        float apart = length(cross(to / far, sun)) / .0046542;
        float gone = high > -.02 ? hidden(apart, .272402 / far / .0046542) : 0.;
        float day = smoothstep(-.04, .32, high) * (.35 + .65 * clamp(high, 0., 1.));
        c = lit * day * 1.6 * (.012 + .988 * pow(1. - gone, 2.1));
        c += lit * vec3(.05, .06, .1) * .25;
        c += pow(textureLod(lights, uv, 0.).r, 1.6) * vec3(1., .72, .38) * smoothstep(.1, -.1, high) * (1. - .7 * puff) * 1.1;
        // the edge of the shadow, and a line for every fifth more of the Sun that's gone
        float line = gone > .002 && gone < .985 ? ring(gone * 5.) : 0.;
        float edge = high > 0. ? 1. - smoothstep(0., fwidth(apart) * 1.6, abs(apart - 1. - .272402 / far / .0046542)) : 0.;
        c = mix(c, vec3(1., .8, .45), max(line * .3, edge * .5));
        // air, bluer to the side
        c += vec3(.12, .3, .75) * pow(1. - sqrt(1. - d * d), 3.) * smoothstep(-.1, .4, high) * .9;
        c *= 1. - smoothstep(1. - 1.6 / r, 1., d);
    }
    c += vec3(.1, .28, .75) * exp(-max(0., d - 1.) * 42.) * smoothstep(-.25, .5, high) * smoothstep(1. - 1.6 / r, 1., d) * .7;
    c = 1. - exp(-c * 1.35);
    o = vec4(pow(c, vec3(1. / 2.2)) + (hash(gl_FragCoord.xy) - .5) / 220., 1.);
}`;
