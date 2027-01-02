import * as THREE from "three";
import { loadTexture, whenLet } from "@/app/arcade/space";

// The ground Vikram came down to, as it is: photographed by NASA's Lunar
// Reconnaissance Orbiter on 3 July 2023, seven weeks before, with the heights
// worked out from the same photographs (NASA/GSFC/Arizona State University:
// NAC_DTM_VIKRAMSITE1; past its edges, LROC's map of the whole Moon and LOLA's
// heights). Metres, from the landing point: x to the right of the way in, z back
// along it, y up. Only what's finer than the photographs' metre is made up.

/** The Sun when the ground was photographed: its light and shadows are in the pictures. */
export const GROUND_SUN = new THREE.Vector3(0.71, 0.292, 0.64).normalize();
const MOON_RADIUS = 1_737_400;

// The heights: a square grid that opens out from the landing point, 2.8 m apart
// there and kilometres at its edge, 90 km off
const HALF = 161;
const SIDE = HALF * 2 + 1;
const NEAR = 60;
const OPENS = Math.log(1 + 90_000 / NEAR);
const HEIGHT_UNIT = 1 / 8;
const lineAt = (k: number) => Math.sign(k) * NEAR * (Math.exp((OPENS * Math.abs(k)) / HALF) - 1);
const lineOf = (m: number) => (Math.sign(m) * HALF * Math.log(1 + Math.abs(m) / NEAR)) / OPENS;

/** How far the Moon has curved away below, this far from the landing point. */
export const curve = (x: number, z: number) => (x * x + z * z) / (2 * MOON_RADIUS);

function shape(heights: Int16Array) {
    const at = new Float32Array(SIDE * SIDE * 3);
    const index = new Uint32Array((SIDE - 1) * (SIDE - 1) * 6);
    for (let j = 0, n = 0; j < SIDE; j++) {
        for (let i = 0; i < SIDE; i++, n += 3) {
            const [x, z] = [lineAt(i - HALF), lineAt(j - HALF)];
            // (level under its feet: the grid is coarser than they are)
            const level = THREE.MathUtils.smoothstep(Math.hypot(x, z), 6, 24);
            at[n] = x;
            at[n + 1] = heights[j * SIDE + i] * HEIGHT_UNIT * level - curve(x, z);
            at[n + 2] = z;
        }
    }
    for (let j = 0, n = 0; j < SIDE - 1; j++) {
        for (let i = 0; i < SIDE - 1; i++, n += 6) {
            const a = j * SIDE + i;
            index.set([a, a + SIDE, a + 1, a + 1, a + SIDE, a + SIDE + 1], n);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(at, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(at.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    return geo;
}

const vertex = /* glsl */ `
    #include <common>
    #include <shadowmap_pars_vertex>
    varying vec3 vAt;
    void main() {
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        #include <worldpos_vertex>
        #include <shadowmap_vertex>
        vAt = position;
    }`;

const fragment = /* glsl */ `
    uniform sampler2D uWide;
    uniform sampler2D uApproach;
    uniform sampler2D uSite;
    uniform sampler2D uClose;
    uniform vec3 uSun;
    uniform float uRing;
    uniform float uBlown;
    uniform float uPixel;
    varying vec3 vAt;
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>

    // One picture over what's there already, its edges let in softly
    vec3 over(vec3 was, sampler2D map, vec4 box, float soft) {
        vec2 uv = (vAt.xz - box.xy) / box.zw;
        vec2 e = min(uv, 1.0 - uv) * box.zw;
        vec3 here = texture2D(map, vec2(uv.x, 1.0 - uv.y)).rgb;
        return mix(was, here, smoothstep(0.0, soft, min(e.x, e.y)));
    }

    vec3 hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        q += dot(q, q.yxz + 33.33);
        return fract((q.xxy + q.yzz) * q.zyx);
    }
    float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i).x, hash(i + vec2(1.0, 0.0)).x, f.x), mix(hash(i + vec2(0.0, 1.0)).x, hash(i + 1.0).x, f.x), f.y);
    }
    // small craters, one here and there to a cell: a bowl with a low rim
    float bowls(vec2 p) {
        vec2 i = floor(p);
        vec3 r = hash(i + 7.0);
        float size = 0.1 + 0.34 * r.z * r.z * r.z;
        float d = length(fract(p) - 0.5 - (r.xy - 0.5) * (1.0 - 2.4 * size) * 0.8) / size;
        float hollow = max(0.0, 1.0 - d * d * 0.8);
        float rim = exp(-(d - 1.0) * (d - 1.0) * 9.0);
        vec2 edge = min(fract(p), 1.0 - fract(p)); // (nothing at the cell's edge, or it would show as a line)
        return smoothstep(0.0, 0.1, min(edge.x, edge.y)) * (rim * 0.028 - hollow * hollow * 0.15) * size * step(0.76, fract(r.x * 17.0)) * (0.35 + 0.65 * fract(r.y * 9.0));
    }
    // The soil itself, finer than the photographs, from one size down:
    // each finer one only while it can be seen
    float soil(vec2 p, float seen, float size) {
        float h = 0.0;
        for (int k = 0; k < 9; k++) {
            float w = smoothstep(0.7, 0.2, seen / size);
            if (w > 0.0) h += w * size * (noise(p / size) * (k < 4 ? 0.07 : 0.095) + (k < 5 ? bowls(p / size + float(k) * 3.7) * 1.2 : 0.0));
            p = mat2(0.8, 0.6, -0.6, 0.8) * p;
            size *= 0.52;
        }
        return h;
    }

    void main() {
        vec3 col = texture2D(uWide, vec2(90000.0 + vAt.x, 90000.0 - vAt.z) / 180000.0).rgb;
        col = over(col, uApproach, vec4(-4096.0, -4096.0, 8192.0, 32768.0), 500.0);
        col = over(col, uSite, vec4(-3072.0, -3072.0, 6144.0, 6144.0), 700.0);
        col = over(col, uClose, vec4(-512.0, -512.0, 1024.0, 1024.0), 160.0);

        // how much ground a pixel covers (seen edge-on it's long and thin, so something between)
        vec3 eye = cameraPosition - vAt;
        float away = length(eye);
        float seen = away * uPixel * pow(max(abs(eye.y) / away, 0.004), -0.6);
        float far = length(vAt.xz);
        // (beside the strip that was photographed closely, the map's own pixels are 120 m)
        float beside = max(smoothstep(2900.0, 3900.0, abs(vAt.x)), smoothstep(24500.0, 26500.0, vAt.z));
        beside = max(beside, smoothstep(-3000.0, -4000.0, vAt.z));
        float size = mix(2.6, 210.0, step(0.001, beside));
        float much = size > 3.0 ? beside : 1.0;
        if (seen < size * 0.7) {
            vec2 toSun = normalize(uSun.xz);
            float e = max(seen * 0.7, 0.008);
            float slope = (soil(vAt.xz + toSun * e, seen, size) - soil(vAt.xz - toSun * e, seen, size)) / (2.0 * e);
            // (facing the low Sun it's brighter, turned from it darker, down to what the ground round it sends back)
            float lit = 0.9 - slope * uSun.y * 12.0 * much;
            col *= 0.1 + min(0.5 * (lit + sqrt(lit * lit + 0.06)), 1.9);
        }
        // where the engines swept it, a little brighter, as the orbiter saw it four days later
        col *= 1.0 + 0.16 * uBlown * smoothstep(26.0, 5.0, far + noise(vAt.xz * 0.35) * 8.0);
        // (in the lander's shadow, what the lit ground round it gives back)
        col *= mix(0.07, 1.0, getShadowMask()) * vec3(1.03, 1.0, 0.955) * 1.5;
        float ring = smoothstep(max(seen * 1.4, 0.12), 0.0, abs(far - 9.0));
        col = mix(col, vec3(1.0, 0.62, 0.12), ring * uRing);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;

export function buildGround(renderer: THREE.WebGLRenderer, manager: THREE.LoadingManager) {
    const loader = new THREE.TextureLoader(manager);
    const map = (name: string) => ({ value: loadTexture(renderer, loader, `isro/ground-${name}.webp`) });
    const maps = { uWide: map("wide"), uApproach: map("approach"), uSite: map("site"), uClose: map("close") };
    const mat = new THREE.ShaderMaterial({
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...maps, uSun: { value: GROUND_SUN }, uRing: { value: 0 }, uBlown: { value: 0 }, uPixel: { value: 0.001 } },
        vertexShader: vertex,
        fragmentShader: fragment,
        lights: true,
    });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    let heights: Int16Array | null = null;
    const url = "/arcade/isro/ground-heights.bin";
    manager.itemStart(url);
    const ask = () => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(url))));
    // (asked for twice; without them it lies flat, which is still the real ground to look at)
    whenLet(renderer, () => {
        void ask()
            .catch(ask)
            .then((b) => new Int16Array(b))
            .catch(() => new Int16Array(SIDE * SIDE))
            .then((h) => {
                heights = h;
                mesh.geometry.dispose();
                mesh.geometry = shape(h);
            })
            .finally(() => manager.itemEnd(url));
    });

    return {
        mesh,
        /** How high the ground is here (its curve apart). */
        height(x: number, z: number) {
            if (!heights) return 0;
            const [i, j] = [x, z].map((m) => THREE.MathUtils.clamp(Math.round(lineOf(m)) + HALF, 0, SIDE - 1));
            return heights[j * SIDE + i] * HEIGHT_UNIT * THREE.MathUtils.smoothstep(Math.hypot(x, z), 6, 24);
        },
        /** The ring round the landing point, and how far the engines have swept the ground. */
        mark(ring: number, blown: number) {
            mat.uniforms.uRing.value = ring;
            mat.uniforms.uBlown.value = blown;
        },
        /** What one pixel of the screen takes in, a metre away. */
        pixel(size: number) {
            mat.uniforms.uPixel.value = size;
        },
        dispose() {
            for (const { value } of Object.values(maps)) value.dispose();
        },
    };
}
