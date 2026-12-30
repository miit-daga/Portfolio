import * as THREE from "three";
import { CATEGORY, type Category } from "@/lib/isro/satellites";
import { keepsPace, lapOf, loopOf, type Live } from "./orbits";

// What the live globe (./satellites-scene.ts) draws of the satellites and round them:
// the points of light, the ways they've come, the loops of those that keep pace with
// the Earth, the marks, and moonlight on the night side.

const KINDS = Object.keys(CATEGORY) as Category[];
export const colourOf = (l: Live) => new THREE.Color(CATEGORY[l.sat.category].colour);

/** One point of light each: a small bright middle, and a little of its colour round it. */
export function buildLights(live: Live[]) {
    const n = live.length;
    const pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(live.flatMap((l) => colourOf(l).toArray())), 3));
    geo.setAttribute("size", new THREE.BufferAttribute(new Float32Array(live.map((l) => (keepsPace(l) ? 1 : 0))), 1));
    const seen = new Float32Array(n).fill(1);
    geo.setAttribute("seen", new THREE.BufferAttribute(seen, 1));
    const uniforms = { uSize: { value: 20 }, uLow: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */ `
            attribute vec3 tint;
            attribute float size;
            attribute float seen;
            uniform float uSize;
            uniform float uLow;
            varying vec3 vTint;
            varying float vSeen;
            void main() {
                vTint = tint;
                vSeen = seen;
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = seen > 0.0 ? uSize * mix(uLow, 1.0, size) : 0.0;
            }`,
        fragmentShader: /* glsl */ `
            varying vec3 vTint;
            varying float vSeen;
            void main() {
                float r = length(gl_PointCoord - 0.5) * 2.0;
                float core = smoothstep(0.24, 0.12, r);
                float glow = exp(-r * r * 7.0) * smoothstep(1.0, 0.6, r);
                // (in the Earth's shadow it shines less)
                vec3 col = mix(vTint, vec3(1.0), 0.72 * vSeen) * core + vTint * glow * (0.35 + 0.5 * vSeen);
                gl_FragColor = vec4(col, 1.0);
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 3;
    return { points, pos, seen, geo, size: (px: number) => (uniforms.uSize.value = px), /** The low ones smaller, from far off. */ crowd: (k: number) => (uniforms.uLow.value = k) };
}

/** The night side as moonlight shows it, over the cities' lights: just enough to tell land from sea. */
export function buildMoonlight(earth: THREE.Mesh, sun: THREE.Vector3) {
    const { uDay, uClouds } = (earth.material as THREE.ShaderMaterial).uniforms;
    const mat = new THREE.ShaderMaterial({
        uniforms: { uDay, uClouds, uSun: { value: sun } },
        vertexShader: "varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: /* glsl */ `
            uniform sampler2D uDay;
            uniform sampler2D uClouds;
            uniform vec3 uSun;
            varying vec2 vUv;
            varying vec3 vN;
            void main() {
                float night = smoothstep(0.12, -0.22, dot(normalize(vN), uSun));
                vec3 land = texture2D(uDay, vUv).rgb * 0.16 + pow(texture2D(uClouds, vUv).r, 1.6) * 0.05;
                gl_FragColor = vec4(land * vec3(0.5, 0.68, 1.0) * night, 1.0);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    return new THREE.Mesh(new THREE.SphereGeometry(1.0006, 128, 96), mat);
}

const STEPS = 150;
/**
 * The way each of the fast ones has come. Its whole orbit is one ring among the stars,
 * which the Earth turns under; the light runs round it, fading behind the satellite.
 * An orbit slowly swings round, so each ring is worked out again now and then, one a frame.
 */
export function buildTails(live: Live[], from: number) {
    const fast = live.filter((l) => !keepsPace(l));
    const n = fast.length * STEPS * 2;
    const at = new Float32Array(n * 3);
    const along = new Float32Array(n);
    const start = new Float32Array(n);
    const tint = new Float32Array(n * 3);
    const lap = new Float32Array(n);
    const kind = new Float32Array(n);
    const made = new Array<number>(fast.length).fill(-Infinity);
    fast.forEach((l, i) => {
        const c = colourOf(l).toArray();
        for (let k = 0; k < STEPS * 2; k++) {
            const j = i * STEPS * 2 + k;
            along[j] = (Math.floor(k / 2) + (k % 2)) / STEPS;
            lap[j] = l.periodMin * 60;
            kind[j] = KINDS.indexOf(l.sat.category);
            tint.set(c, j * 3);
        }
    });
    const geo = new THREE.BufferGeometry();
    const attribute = (name: string, a: Float32Array, size: number) => geo.setAttribute(name, new THREE.BufferAttribute(a, size));
    attribute("position", at, 3);
    attribute("along", along, 1);
    attribute("start", start, 1);
    attribute("tint", tint, 3);
    attribute("lap", lap, 1);
    attribute("kind", kind, 1);
    const make = (i: number, t: number) => {
        const ring = lapOf(fast[i], t, STEPS);
        for (let k = 0; k < STEPS; k++) {
            ring[k].toArray(at, (i * STEPS + k) * 6);
            ring[k + 1].toArray(at, (i * STEPS + k) * 6 + 3);
        }
        start.fill((t - from) / 1000, i * STEPS * 2, (i + 1) * STEPS * 2);
        made[i] = t;
        geo.attributes.position.needsUpdate = geo.attributes.start.needsUpdate = true;
    };
    fast.forEach((_, i) => make(i, from));
    const uniforms = { uNow: { value: 0 }, uKinds: { value: new Array(KINDS.length).fill(1) }, uStrong: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */ `
            attribute float along;
            attribute float start;
            attribute float lap;
            attribute float kind;
            attribute vec3 tint;
            uniform float uNow;
            uniform float uKinds[${KINDS.length}];
            varying float vBack;
            varying vec3 vTint;
            void main() {
                // how far behind it this is, as a part of a lap
                vBack = fract((uNow - start) / lap) - along;
                vTint = tint * uKinds[int(kind + 0.5)];
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
        fragmentShader: /* glsl */ `
            uniform float uStrong;
            varying float vBack;
            varying vec3 vTint;
            void main() {
                float back = vBack < 0.0 ? vBack + 1.0 : vBack;
                gl_FragColor = vec4(vTint * (0.05 + 0.8 * exp(-back * 9.0)) * uStrong, 1.0);
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    let turn = 0;
    return {
        lines,
        /** `strong`: fainter while one of them is picked. */
        draw(t: number, hidden: Set<Category>, strong: number) {
            uniforms.uNow.value = (t - from) / 1000;
            uniforms.uStrong.value = strong;
            KINDS.forEach((k, i) => (uniforms.uKinds.value[i] = hidden.has(k) ? 0 : 1));
            if (!fast.length) return;
            turn = (turn + 1) % fast.length;
            if (Math.abs(t - made[turn]) > 25 * 60_000) make(turn, t);
        },
    };
}

/** The loops the slow ones trace over the ground: NavIC's figure-eights, and the smaller wanderings of the rest. */
export function buildLoops(live: Live[], from: number) {
    const group = new THREE.Group();
    const loops = live.filter(keepsPace).map((l) => {
        // (left open: one that's drifting doesn't come back to where it began)
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(loopOf(l, from, 140)), new THREE.LineBasicMaterial({ color: colourOf(l), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
        group.add(line);
        return { line, kind: l.sat.category };
    });
    return { group, draw: (hidden: Set<Category>) => loops.forEach((o) => (o.line.visible = !hidden.has(o.kind))) };
}

function ringPicture(draw: (g: CanvasRenderingContext2D) => void) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.strokeStyle = g.fillStyle = "white";
    draw(g);
    return new THREE.CanvasTexture(c);
}
const circle = (g: CanvasRenderingContext2D, r: number, fill = false) => {
    g.beginPath();
    g.arc(64, 64, r, 0, Math.PI * 2);
    if (fill) g.fill();
    else g.stroke();
};
/** The ring round the one that's picked (four short arcs), and the visitor's own place (a ring with a dot, so it isn't taken for a satellite). */
export function buildMarks() {
    const sprite = (map: THREE.Texture, size: number, over: boolean) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, sizeAttenuation: false, depthTest: !over, transparent: true, depthWrite: false }));
        s.scale.setScalar(size);
        s.visible = false;
        s.renderOrder = 5;
        return s;
    };
    const picked = sprite(
        ringPicture((g) => {
            g.lineWidth = 5;
            for (let i = 0; i < 4; i++) {
                g.beginPath();
                g.arc(64, 64, 52, (i + 0.22) * (Math.PI / 2), (i + 0.78) * (Math.PI / 2));
                g.stroke();
            }
        }),
        0.036,
        true,
    );
    const home = sprite(
        ringPicture((g) => {
            g.lineWidth = 9;
            circle(g, 46);
            circle(g, 17, true);
        }),
        0.017,
        false,
    );
    return { picked, home };
}
