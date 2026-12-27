/** Looking down on a real place, from the roofs to the Moon. All in kilometres, in a frame that stands on the ground under the camera: x east, y north, z up. */
export const VIEW_GLSL = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform vec2 size; uniform float h, tilt, half_, time, lat, back, streets; uniform vec4 levels[9]; uniform vec4 street;
uniform sampler2DArray pictures; uniform sampler2D ways, globe, clouds;
out vec4 o;
const float R = 6371., PI = 3.14159265, TOP = 90.;
const vec3 AIR = vec3(5.8e-3, 13.5e-3, 33.1e-3); // how readily air scatters red, green and blue, a km
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }

/** Where a spot is on the flat map, from the one under the camera; the spot as an arrow from the Earth's middle. */
vec2 onMap(vec3 n) {
    float s = sin(lat), c = cos(lat), l = atan(n.x, n.z * c - n.y * s);
    if (dot(n.xy, n.xy) < 4e-4) {
        // (near by, in a way that keeps the small differences the exact one would lose)
        float x = n.x / (n.z * c - n.y * s), d = n.y - n.x * n.x * s / c * .5;
        return vec2(x - x * x * x / 3., -(d / c + d * d * s / (2. * c * c))) / (2. * PI);
    }
    float sn = clamp(n.z * s + n.y * c, -.9999, .9999);
    float at = .5 * log((1. + sn) / (1. - sn)), from = .5 * log((1. + s) / (1. - s));
    return vec2(l, from - at) / (2. * PI);
}
uniform float lon;
vec2 onGlobe(vec3 n) {
    float s = sin(lat), c = cos(lat);
    return vec2(fract((lon + atan(n.x, n.z * c - n.y * s)) / (2. * PI) + .5), .5 - asin(clamp(n.z * s + n.y * c, -1., 1.)) / PI);
}

vec3 ground(vec3 n, float dotKm) {
    vec3 c = pow(textureLod(globe, onGlobe(n), max(0., log2(dotKm / 10.))).rgb, vec3(2.2)) * 1.25;
    vec2 m = onMap(n);
    for (int i = 8; i >= 0; i--) {
        vec4 l = levels[i];
        if (l.w <= 0.) continue;
        vec2 uv = l.xy + m * l.z, in_ = min(uv, 1. - uv);
        float near = smoothstep(0., i > 4 ? .3 : .16, min(in_.x, in_.y)) * l.w;
        if (near <= 0.) continue;
        // (a dot of the finest is some 10 m across, and each one coarser twice that)
        float dot_ = .0096 * cos(lat) * exp2(float(i));
        vec3 t = textureLod(pictures, vec3(uv, float(i)), max(0., log2(dotKm / dot_))).rgb;
        // (NASA's are brighter than Sentinel's to begin with)
        c = mix(c, i > 5 ? pow(t, vec3(2.2)) * 1.25 : pow(t, vec3(2.2)) * 2.3, near);
    }
    if (streets > 0.) {
        vec2 uv = street.xy + m * street.z, in_ = min(uv, 1. - uv);
        float near = smoothstep(0., .06, min(in_.x, in_.y)) * streets * street.w;
        if (near > 0.) { vec4 w = textureLod(ways, uv, max(0., log2(dotKm / (.0048 * cos(lat))))); c = mix(c, w.rgb / max(w.a, .001), w.a * near); }
    }
    return c;
}

/** How thick the clouds are over a spot (in km from the town), as fine as can be seen from here. */
float puffs(vec2 at, float dotKm) {
    float v = 0., a = .5, f = .22, all = 0.;
    for (int i = 0; i < 6; i++) { float k = a * smoothstep(.6, .15, dotKm * f); v += k * noise(at * f + float(i) * 7.3 + time * .006); all += a; v += (a - k) * .5; a *= .52; f *= 2.13; }
    return smoothstep(.5, .74, v / all);
}

/** How much air a line of sight goes through, and how much haze, in km of what there is on the ground: from s0 to s1, measured from where it passes nearest the Earth's middle, p from it. */
vec2 airAlong(float p, float s0, float s1) {
    vec2 sum = vec2(0.); float ds = (s1 - s0) / 18.;
    for (int i = 0; i < 18; i++) { float s = s0 + (float(i) + .5) * ds, up = max(0., sqrt(p * p + s * s) - R); sum += exp(-up / vec2(8., 1.3)); }
    return sum * ds;
}

void main() {
    vec2 q = (gl_FragCoord.xy - size * .5) / size.y * 2. * half_;
    float c = cos(tilt), s = sin(tilt);
    vec3 d = normalize(vec3(q.x, s + q.y * c, -c + q.y * s));
    float far = R + h, near = far * length(d.xy), s0 = far * d.z;
    float pixel = 2. * half_ / size.y;
    bool hits = d.z < 0. && near < R;
    float top = R + TOP;
    float into = near < top ? sqrt(top * top - near * near) : 0.;
    float from = max(s0, -into), to = hits ? -sqrt(R * R - near * near) : into;
    vec2 through = near < top && to > from ? airAlong(near, from, to) : vec2(0.);
    float air = through.x, haze = 1. - exp(-through.y * .062);
    vec3 light = vec3(0.);
    float whole = smoothstep(2500., 16000., h);
    vec3 sun = normalize(vec3(.62, .3, .72));
    if (hits) {
        // (the two ways of working it out are each good where the other isn't)
        float t = (h * (2. * R + h)) / (-far * d.z + sqrt(max(0., far * far * d.z * d.z - h * (2. * R + h))));
        vec3 n = vec3(d.xy * t, R + h + d.z * t) / R;
        float dotKm = t * pixel / max(.12, sqrt(max(0., 1. - near * near / (R * R))));
        vec3 land = ground(n, dotKm);
        // clouds, two km up, parting over the town so it can be seen
        vec2 km = vec2(n.x, n.y + 0.) * R - vec2(0., back * R);
        float high = smoothstep(120., 700., h);
        float apart = mix(smoothstep(.25, 1.5, length(km) / max(3., h * .5)), 1., high);
        float puff = h > 2. ? mix(puffs(km, dotKm) * .92, pow(textureLod(clouds, onGlobe(n), max(0., log2(dotKm / 20.))).r, 1.5) * .85, high) * apart : 0.;
        land = mix(land, vec3(.93), puff);
        float day = smoothstep(-.08, .3, dot(n, sun)) * (.3 + .7 * max(0., dot(n, sun)));
        light = land * mix(1., day * 1.15, whole) * exp(-AIR * air * .7);
        // (looking down there's less of its light than looking along: it's bright only where it's deep)
        light += (1. - exp(-AIR * air)) * vec3(.62, .74, .95) * mix(.34, 1., 1. - exp(-air * .012)) * mix(1., day, whole);
        light = mix(light, vec3(.72, .8, .9), haze);
    } else {
        light = (1. - exp(-AIR * air)) * vec3(.62, .74, .95) * mix(1., smoothstep(-.3, .5, dot(d, sun) + .35), whole);
        light = mix(light, vec3(.72, .8, .9), haze);
        // over the clouds' heads, from under them
        if (h < 2. && d.z > .02) { float up = (2. - h) / d.z; light = mix(light, vec3(.92), puffs(d.xy * up - vec2(0., back * R), up * pixel) * exp(-up * .02)); }
        vec2 g = floor(gl_FragCoord.xy / (size.y * .006)), f = fract(gl_FragCoord.xy / (size.y * .006)) - .5;
        light += step(.996, hash(g)) * exp(-dot(f, f) * 26.) * (.25 + hash(g + 7.)) * exp(-air * .25) * smoothstep(20., 90., h);
    }
    // going through them
    float in_ = exp(-pow((h - 2.) / .3, 2.));
    light = mix(light, vec3(.86, .89, .93), in_ * (.62 + .3 * noise(q * 2.4 + vec2(time * .12, h * 9.))));
    light = 1. - exp(-light * 1.75);
    o = vec4(pow(light, vec3(1. / 2.2)) + (hash(gl_FragCoord.xy + fract(time)) - .5) / 220., 1.);
}`;
