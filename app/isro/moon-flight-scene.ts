import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { buildEarth } from "@/app/arcade/earth";
import { glowTexture, starPoints } from "@/app/arcade/space";
import { buildWorld } from "@/app/arcade/worlds";
import { buildLanding } from "./landing-scene";

// The picture behind ./moon-flight.tsx: Chandrayaan-3's forty days, to scale. One
// unit is the Earth's radius; every orbit has its real size and shape (ISRO's
// figures, the same as ./journeys.tsx) and the Moon its real size and distance.
// Only the craft, a point of light, is drawn larger than life. draw(p) paints the
// flight at p, 0 to 1, and dissolves into the landing from close by
// (./landing-scene.ts); it has no clock of its own.
//
// Angles in the Earth-Moon plane run eastward from the direction of the Moon,
// which stays put here (the Sun goes round instead, as it does seen from there).

const KM = 1 / 6371;
const RAD = Math.PI / 180;
const R_MOON = 1737 * KM;
const flat = (deg: number, el = 0) => new THREE.Vector3(Math.cos(el * RAD) * Math.cos(deg * RAD), Math.sin(el * RAD), -Math.cos(el * RAD) * Math.sin(deg * RAD));

// Sriharikota, 40 degrees of orbit short of the first low point; that and its
// latitude tilt the orbit by 21.6 degrees (the real one: 21.3)
const PAD = { lat: 13.72, lon: 80.23, before: 40 };
const TILT = Math.asin(Math.sin(PAD.lat * RAD) / Math.sin(PAD.before * RAD));
const U = new THREE.Vector3(1, 0, 0);
const V = new THREE.Vector3(0, Math.sin(TILT), -Math.cos(TILT));
const inPlane = (deg: number, r: number) => U.clone().multiplyScalar(Math.cos(deg * RAD) * r).addScaledVector(V, Math.sin(deg * RAD) * r);
const PAD_AT = inPlane(180 - PAD.before, 1);
const PAD_DEG = Math.atan2(-PAD_AT.z, PAD_AT.x) / RAD;

// The Moon, where the last orbit's far end meets it, its near side to the Earth
const MOON = new THREE.Vector3((6371 + 369328 + 164) * KM + R_MOON, 0, 0);
// Its orbits go over the poles. The first is met on the side facing the Earth; from
// there they come round, a little each time, to pass over the landing site (69.37 S, 32.32 E)
const SITE = { lat: -69.37, lon: 32.32 };
const H = flat(180 + SITE.lon);
const DOWN = new THREE.Vector3(0, -1, 0);
const over = (deg: number, r: number) => MOON.clone().addScaledVector(H, Math.cos(deg * RAD) * r).addScaledVector(DOWN, Math.sin(deg * RAD) * r);
const SITE_AT = over(-SITE.lat, R_MOON);

/** Round an orbit from its low point, as Kepler has it: [toward the far end, across], for a fraction of its period. */
function kepler(rp: number, ra: number, f: number): [number, number] {
    const a = (rp + ra) / 2;
    const e = (ra - rp) / (ra + rp);
    const M = f * Math.PI * 2;
    let E = M;
    for (let i = 0; i < 14; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    return [-a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E)];
}
const roundEarth = (lo: number, hi: number, f: number) => {
    const [x, y] = kepler(1 + lo * KM, 1 + hi * KM, f);
    return U.clone().multiplyScalar(x).addScaledVector(V, -y);
};
const roundMoon = (lo: number, hi: number, f: number, turned = 1) => {
    const [x, y] = kepler(R_MOON + lo * KM, R_MOON + hi * KM, f);
    return MOON.clone().addScaledVector(turned === 1 ? H : flat(180 + SITE.lon * turned), -x).addScaledVector(DOWN, y);
};

const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

// The legs, by when each begins and ends in p
// (`e`: how stretched the orbit is, to draw its tight turns as finely as its long sides)
type Leg = { from: number; to: number; e?: number; at: (f: number) => THREE.Vector3 };
const stretch = (r: number, lo: number, hi: number) => ((hi - lo) * KM) / (2 * r + (hi + lo) * KM);
const earthLeg = (from: number, to: number, lo: number, hi: number): Leg => ({ from, to, e: stretch(1, lo, hi), at: (f) => roundEarth(lo, hi, f) });
const moonLeg = (from: number, to: number, lo: number, hi: number, turn: [number, number] = [1, 1]): Leg => ({ from, to, e: stretch(R_MOON, lo, hi), at: (f) => roundMoon(lo, hi, f, turn[0] + (turn[1] - turn[0]) * f) });
const LEGS: Leg[] = [
    { from: 0.025, to: 0.09, at: (f) => inPlane(180 - PAD.before + PAD.before * f * f, 1 + 170 * KM * smooth(0, 0.8, f)) },
    earthLeg(0.09, 0.15, 170, 36500),
    earthLeg(0.15, 0.2, 173, 41762),
    earthLeg(0.2, 0.25, 226, 41603),
    earthLeg(0.25, 0.3, 228, 51400),
    earthLeg(0.3, 0.355, 233, 71351),
    earthLeg(0.355, 0.42, 236, 127603),
    { from: 0.42, to: 0.6, at: (f) => roundEarth(288, 369328, f * 0.5) },
    moonLeg(0.6, 0.68, 164, 18074, [0, 0.4]),
    moonLeg(0.68, 0.73, 170, 4313, [0.4, 0.75]),
    moonLeg(0.73, 0.77, 174, 1437, [0.75, 1]),
    moonLeg(0.77, 0.81, 153, 163),
    moonLeg(0.81, 0.885, 153, 163),
    // the powered descent, from 30 km (its way down stretched out, to be seen)
    { from: 0.885, to: 0.955, at: (f) => over(-SITE.lat * f, R_MOON + 30 * KM * (1 - f * f)) },
];
const SEPARATION = 0.858; // (on the side the camera sees)

// The camera: what it looks at, from which side, and how far off. Between these it
// passes through each at speed, never stopping
const M = (x: number, y: number, z: number) => MOON.clone().add(new THREE.Vector3(x, y, z));
const SHOTS: { t: number; on: THREE.Vector3; side: number; up: number; far: number }[] = [
    { t: 0, on: PAD_AT, side: 150, up: 6, far: 0.95 },
    { t: 0.05, on: PAD_AT.clone().multiplyScalar(0.9), side: 146, up: 16, far: 1.7 },
    { t: 0.1, on: new THREE.Vector3(0.6, -0.3, 0), side: 124, up: 28, far: 5.4 },
    { t: 0.155, on: new THREE.Vector3(2.7, -0.7, 0), side: 108, up: 38, far: 10.5 },
    { t: 0.29, on: new THREE.Vector3(3.9, -1, 0), side: 100, up: 38, far: 14 },
    { t: 0.41, on: new THREE.Vector3(9.4, -2, 0), side: 94, up: 36, far: 28 },
    { t: 0.5, on: new THREE.Vector3(29.6, -4, 0), side: 91, up: 22, far: 60 },
    { t: 0.565, on: M(-5, -0.8, 0), side: 106, up: 16, far: 17 },
    { t: 0.615, on: M(1.1, -0.35, -0.1), side: 118, up: 12, far: 6.4 },
    { t: 0.67, on: M(1, -0.3, -0.1), side: 88, up: 12, far: 5 },
    { t: 0.73, on: M(0.12, -0.07, 0), side: 26, up: 10, far: 2.1 },
    { t: 0.8, on: M(0, -0.03, 0), side: -44, up: 2, far: 1.3 },
    { t: 0.87, on: M(0, -0.05, 0), side: -98, up: -12, far: 1.1 },
    { t: 0.95, on: SITE_AT.clone().lerp(MOON, 0.18), side: -122, up: -26, far: 0.56 },
    { t: 1, on: SITE_AT.clone().lerp(MOON, 0.05), side: -128, up: -28, far: 0.4 },
];
/** A smooth curve through values at uneven times (a cubic Hermite spline). */
function through(at: number, pick: (s: (typeof SHOTS)[number]) => number) {
    const n = SHOTS.length;
    let i = 0;
    while (i < n - 2 && at > SHOTS[i + 1].t) i++;
    const slope = (k: number) => {
        const a = SHOTS[Math.max(0, k - 1)];
        const b = SHOTS[Math.min(n - 1, k + 1)];
        return (pick(b) - pick(a)) / (b.t - a.t);
    };
    const [a, b] = [SHOTS[i], SHOTS[i + 1]];
    const d = b.t - a.t;
    const f = THREE.MathUtils.clamp((at - a.t) / d, 0, 1);
    const f2 = f * f;
    const f3 = f2 * f;
    return pick(a) * (2 * f3 - 3 * f2 + 1) + slope(i) * d * (f3 - 2 * f2 + f) + pick(b) * (3 * f2 - 2 * f3) + slope(i + 1) * d * (f3 - f2);
}

export type Spot = { x: number; y: number; seen: boolean };

/** Lets one picture show through another: what was drawn into `target`, laid over what's drawn now. */
function buildDissolve() {
    const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType });
    const mat = new THREE.MeshBasicMaterial({ map: target.texture, transparent: true, depthTest: false, depthWrite: false });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    const scene = new THREE.Scene().add(sheet);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return {
        target,
        lay(renderer: THREE.WebGLRenderer, opacity: number) {
            mat.opacity = opacity;
            renderer.autoClear = false;
            renderer.render(scene, camera);
            renderer.autoClear = true;
        },
        dispose() {
            target.dispose();
            mat.dispose();
            sheet.geometry.dispose();
        },
    };
}

/** Throws where there's no WebGL. `changed` is called as each picture arrives. */
export function buildMoonFlight(canvas: HTMLCanvasElement, changed: () => void) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0x000000, 1);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.02, 3000);
    const stars = starPoints(1500, new THREE.LoadingManager(changed));
    scene.add(stars);

    const earthSun = new THREE.Vector3();
    const moonSun = new THREE.Vector3();
    const earth = buildEarth(renderer, 1, earthSun, true);
    earth.earth.rotation.y = (PAD_DEG - PAD.lon) * RAD;
    earth.update(0);
    scene.add(earth.group);
    const moon = buildWorld(renderer, "moon", R_MOON, moonSun);
    moon.group.position.copy(MOON);
    moon.group.children[0].rotation.y = Math.PI;
    scene.add(moon.group);

    // Each leg's path: bright as it's flown, faint after
    const mats: LineMaterial[] = [];
    const paths = LEGS.map((leg) => {
        const n = 320;
        const e = leg.e ?? 0;
        // (even steps round the ellipse, not in time: when each is reached)
        const when = Array.from({ length: n + 1 }, (_, i) => i / n - (e * Math.sin((i / n) * Math.PI * 2)) / (Math.PI * 2));
        const pts = when.flatMap((f) => leg.at(f).toArray());
        const geo = new LineGeometry().setPositions(pts);
        const mat = new LineMaterial({ color: 0x5eead4, linewidth: 2.2, transparent: true, depthWrite: false });
        mats.push(mat);
        const line = new Line2(geo, mat);
        line.frustumCulled = false;
        scene.add(line);
        return { leg, geo, mat, line, when };
    });

    const dot = glowTexture();
    const light = (colour: number, size: number) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: colour, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        s.scale.setScalar(size);
        scene.add(s);
        return s;
    };
    const glow = light(0xfbbf24, 0.075);
    const craft = light(0xfff3d6, 0.026);
    const carrier = light(0xcbd5e1, 0.03);
    const site = light(0xfbbf24, 0.05);
    site.material.depthTest = false;
    site.position.copy(SITE_AT).sub(MOON).multiplyScalar(1.004).add(MOON);

    const landing = buildLanding(renderer, changed);
    const dissolve = buildDissolve();

    let looks = 0;
    const arriving = window.setInterval(() => {
        changed();
        if (++looks > 100 || (earth.ready() && moon.ready())) {
            window.clearInterval(arriving);
            if (earth.ready()) earth.sharpen(changed); // (the launch is seen from close by)
        }
    }, 250);

    let w = 1;
    let h = 1;
    const v = new THREE.Vector3();
    const toEye = new THREE.Vector3();
    /** Where a point is on the screen, and whether a world stands in front of it. */
    const spot = (at: THREE.Vector3): Spot => {
        const behind = (c: THREE.Vector3, r: number) => {
            toEye.copy(at).sub(camera.position);
            const far = toEye.length();
            toEye.divideScalar(far);
            v.copy(c).sub(camera.position);
            const along = v.dot(toEye);
            return along > 0 && along < far - r * 0.1 && v.lengthSq() - along * along < r * r * 0.98;
        };
        const hidden = behind(earth.group.position, 1) || behind(MOON, R_MOON);
        v.copy(at).project(camera);
        return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, seen: !hidden && v.z < 1 };
    };
    const at = (p: number) => {
        const leg = LEGS.find((l) => p < l.to) ?? LEGS[LEGS.length - 1];
        return leg.at(THREE.MathUtils.clamp((p - leg.from) / (leg.to - leg.from), 0, 1));
    };

    return {
        ready: () => earth.ready() && moon.ready() && landing.ready(),
        resize(width: number, height: number) {
            w = width;
            h = height;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            mats.forEach((m) => m.resolution.set(w, h));
            landing.resize(w, h);
            const { x, y } = renderer.getDrawingBufferSize(new THREE.Vector2());
            dissolve.target.setSize(x, y);
        },
        /** The landing from close by, `q` of the way through it, with `left` of the flight still showing over it (0 to 1). */
        land(p: number, q: number, left: number) {
            if (left > 0) {
                renderer.setRenderTarget(dissolve.target);
                this.draw(p);
                renderer.setRenderTarget(null);
            }
            const flown = renderer.toneMappingExposure;
            const high = landing.draw(q);
            renderer.toneMappingExposure = flown;
            if (left > 0) dissolve.lay(renderer, left);
            return high;
        },
        draw(p: number) {
            const on = new THREE.Vector3(through(p, (s) => s.on.x), through(p, (s) => s.on.y), through(p, (s) => s.on.z));
            const far = Math.exp(through(p, (s) => Math.log(s.far)));
            camera.position.copy(flat(through(p, (s) => s.side), through(p, (s) => s.up)).multiplyScalar(far)).add(on);
            camera.lookAt(on);
            stars.position.copy(camera.position);
            // The Sun: a July afternoon at Sriharikota (2:35 pm), and a day's worth further round
            // each day; at the Moon, from just past full round to the morning of the landing
            earthSun.copy(flat(PAD_DEG - 38.75 + 24 * smooth(0.09, 0.6, p), 21));
            moonSun.copy(flat(132 - 219 * THREE.MathUtils.clamp((p - 0.6) / 0.29, 0, 1), 0));
            renderer.toneMappingExposure = 1 - 0.25 * smooth(0.55, 0.62, p);
            earth.group.visible = p < 0.66;
            moon.group.visible = p > 0.3;

            const here = at(p);
            craft.position.copy(here);
            glow.position.copy(here);
            const lit = smooth(0.02, 0.03, p);
            craft.material.opacity = lit;
            glow.material.opacity = lit * 0.55;
            // the propulsion module, going on round the Moon as Vikram drops behind
            const parted = p >= SEPARATION;
            carrier.visible = parted && p < 0.93;
            // (down by the surface the light would be cut in half by it)
            craft.material.depthTest = glow.material.depthTest = p < 0.9;
            const lead = parted ? Math.min(0.16, (p - SEPARATION) * 3) : 0;
            carrier.position.copy(roundMoon(153, 163, (p - 0.81) / 0.075 + lead));
            site.material.opacity = smooth(0.93, 0.96, p) * 0.9;
            for (const { leg, geo, mat, line, when } of paths) {
                const f = THREE.MathUtils.clamp((p - leg.from) / (leg.to - leg.from), 0, 1);
                const nearMoon = leg.from >= 0.6;
                line.visible = f > 0 && (nearMoon ? true : p < 0.63);
                const flown = when.findIndex((x) => x >= f);
                geo.instanceCount = Math.max(1, flown < 0 ? when.length - 1 : flown);
                // (the old orbits clear away for the landing)
                mat.opacity = f < 1 ? 0.95 : (0.95 - 0.73 * smooth(leg.to, leg.to + 0.03, p)) * (leg === LEGS[LEGS.length - 1] ? 1 : 1 - smooth(0.87, 0.92, p));
            }
            renderer.render(scene, camera);
            const fromEarth = Math.max(0, here.length() - 1) / KM;
            return {
                craft: spot(here),
                earth: spot(new THREE.Vector3(0, 0, 0).add(new THREE.Vector3(0, 1, 0))),
                moon: spot(MOON.clone().add(new THREE.Vector3(0, R_MOON, 0))),
                carrier: spot(carrier.position),
                site: spot(site.position),
                fromEarth,
                overMoon: Math.max(0, here.distanceTo(MOON) - R_MOON) / KM,
            };
        },
        /** Draws each part once, unseen: the first time is the slow one. */
        warm() {
            for (const q of [0, 0.3, 0.8, 1]) this.land(0.95, q, 0.5);
            for (const p of [0.95, 0.7, 0.5, 0.3, 0.05, 0]) this.draw(p);
        },
        dispose() {
            window.clearInterval(arriving);
            earth.dispose();
            moon.dispose();
            landing.dispose();
            dissolve.dispose();
            scene.traverse((o) => {
                const m = o as THREE.Mesh;
                m.geometry?.dispose();
                if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => q.dispose());
            });
            dot.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
        },
    };
}
