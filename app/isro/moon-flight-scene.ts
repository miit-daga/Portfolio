import * as THREE from "three";
import { buildEarth } from "@/app/arcade/earth";
import { glowTexture, starPoints } from "@/app/arcade/space";
import { craftAt, flat, KM, LEGS, MOON, moonShort, PAD, PAD_AT, PAD_DEG, R_MOON, RAD, roundMoon, SEPARATION, SITE_AT, smooth, sunAtEarth, sunAtMoon } from "./flight-path";
import { buildLanding } from "./landing-scene";
import { buildMoon } from "./moon";
import { buildRides, type World } from "./rides";
import { buildTrail } from "./trail";

// The pictures behind ./moon-flight.tsx: Chandrayaan-3's forty days, to scale
// (./flight-path.ts), seen from far off here, from beside the craft at five moments of
// it (./rides.ts), and down to the ground (./landing-scene.ts), each dissolving into
// the next. show() paints one place in the film; nothing here has a clock of its own.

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
    { t: 0.87, on: M(0, -0.05, 0), side: -112, up: -12, far: 1.1 },
    { t: 0.95, on: SITE_AT.clone().lerp(MOON, 0.18), side: -138, up: -26, far: 0.56 },
    { t: 1, on: SITE_AT.clone().lerp(MOON, 0.05), side: -146, up: -28, far: 0.4 },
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

// When its engine fires, in p: at each low point
const BURNS = LEGS.slice(1, 11).map((l) => l.to).concat(LEGS[0].to);

/** Each leg's way: bright behind the craft as it's flown, faint after. */
function buildTrails(scene: THREE.Scene) {
    const n = 320;
    const legs = LEGS.map((leg) => {
        const e = leg.e ?? 0;
        // (even steps round the ellipse, not in time: when each is reached)
        const when = Array.from({ length: n + 1 }, (_, i) => i / n - (e * Math.sin((i / n) * Math.PI * 2)) / (Math.PI * 2));
        const trail = buildTrail(when.map((f) => leg.at(f)));
        scene.add(trail.line);
        return { leg, trail, when };
    });
    // the Moon's own way round to where they meet
    const moons = buildTrail(Array.from({ length: 121 }, (_, i) => flat(moonShort(0) * (1 - i / 120)).multiplyScalar(MOON.x)), { colour: 0xa9b4c2, width: 1.2 });
    scene.add(moons.line);
    const last = LEGS[LEGS.length - 1];
    return {
        lines: [...legs.map((l) => l.trail.line), moons.line],
        resize: (w: number, h: number) => [...legs.map((l) => l.trail), moons].forEach((t) => t.material.resolution.set(w, h)),
        draw(p: number) {
            for (const { leg, trail, when } of legs) {
                const f = THREE.MathUtils.clamp((p - leg.from) / (leg.to - leg.from), 0, 1);
                const seen = f > 0 && (leg.from >= 0.6 || p < 0.63) ? 1 : 0;
                const flown = when.findIndex((x) => x >= f);
                const head = flown < 1 ? (f > 0.5 ? 1 : 0) : (flown - 1 + (f - when[flown - 1]) / Math.max(1e-6, when[flown] - when[flown - 1])) / n;
                // (once it's done the brightness drains out of it, and the old orbits clear away for the landing)
                const done = smooth(leg.to, leg.to + 0.045, p);
                const clear = leg === last ? 1 : 1 - smooth(0.87, 0.92, p);
                trail.show(head, seen * (1 - done), 0.3, seen * clear * (0.16 * Math.min(1, f * 4)));
            }
            const near = smooth(0.36, 0.43, p) * (1 - smooth(0.57, 0.61, p));
            moons.show(1 - moonShort(p) / moonShort(0), near * 0.6, 0.08, 0);
        },
    };
}

/** The craft and the rest that's too small to see from here: points of light, and the flare of the engine. */
function buildLights(scene: THREE.Scene) {
    const dot = glowTexture();
    const light = (colour: number, size: number) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: colour, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        s.scale.setScalar(size);
        scene.add(s);
        return s;
    };
    const halo = light(0xa8cfff, 0.03);
    const flare = light(0xffa257, 0.075);
    const craft = light(0xffffff, 0.0125);
    const carrier = light(0xcbd5e1, 0.014);
    const site = light(0xfbbf24, 0.03);
    site.material.depthTest = false;
    site.position.copy(SITE_AT).sub(MOON).multiplyScalar(1.004).add(MOON);
    return {
        all: [halo, flare, craft, carrier, site],
        craft,
        carrier,
        site,
        draw(p: number, here: THREE.Vector3) {
            for (const s of [halo, flare, craft]) s.position.copy(here);
            const lit = smooth(0.02, 0.03, p);
            const firing = Math.max(smooth(0.026, 0.03, p) * (1 - smooth(0.078, 0.09, p)), smooth(0.886, 0.893, p), ...BURNS.map((b) => 1 - smooth(0, 0.0065, Math.abs(p - b))));
            craft.material.opacity = lit;
            halo.material.opacity = lit * 0.4;
            flare.material.opacity = lit * firing * 0.85;
            // (down by the surface the light would be cut in half by it)
            for (const s of [halo, flare, craft]) s.material.depthTest = p < 0.9;
            // the propulsion module, going on round the Moon as Vikram drops behind
            const parted = p >= SEPARATION;
            const lead = parted ? Math.min(0.16, (p - SEPARATION) * 3) : 0;
            carrier.position.copy(roundMoon(153, 163, (p - 0.81) / 0.075 + lead));
            carrier.material.opacity = parted && p < 0.93 ? 1 : 0;
            site.material.opacity = smooth(0.93, 0.96, p) * 0.9;
        },
        dispose: () => dot.dispose(),
    };
}

/** The Earth, the Moon and the stars, as they are at each point of the flight. */
function buildWorlds(renderer: THREE.WebGLRenderer, scene: THREE.Scene, changed: () => void) {
    const stars = starPoints(1500, new THREE.LoadingManager(changed));
    const [earthSun, moonSun] = [new THREE.Vector3(), new THREE.Vector3()];
    const earth = buildEarth(renderer, 1, earthSun, true);
    earth.earth.rotation.y = (PAD_DEG - PAD.lon) * RAD;
    earth.update(0);
    const air = (earth.group.children[1] as THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>);
    air.renderOrder = 4;
    const thick = air.material.uniforms.uH.value as number;
    const moon = buildMoon(renderer, R_MOON, moonSun, true, changed);
    scene.add(stars, earth.group, moon.group);
    return {
        stars,
        earth,
        moon,
        /** `near`: from low over the Earth, where its air is as thin as it really is. */
        set(p: number, near: boolean) {
            earthSun.copy(sunAtEarth(p));
            moonSun.copy(sunAtMoon(p));
            air.material.uniforms.uH.value = near ? 0.0016 : thick;
            air.material.uniforms.uAlpha.value = near ? 0.55 : 1;
            const short = moonShort(p);
            moon.group.position.copy(flat(short)).multiplyScalar(MOON.x);
            moon.group.rotation.y = short * RAD;
            earth.group.visible = p < 0.66;
            moon.group.visible = p > 0.3;
        },
    };
}

export type Frame = {
    /** how far through the flight, seen from far off */
    p: number;
    /** a ride beside the craft: which, and how far through it */
    ride?: { i: number; r: number };
    /** the landing: how far through it */
    q?: number;
    /** how much of the far view still shows over the near one, 0 to 1 */
    left: number;
};

/** Throws where there's no WebGL. `changed` is called as each picture arrives. */
export function buildMoonFlight(canvas: HTMLCanvasElement, changed: () => void) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0x000000, 1);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.02, 3000);
    const { stars, earth, moon, set } = buildWorlds(renderer, scene, changed);
    const trails = buildTrails(scene);
    const lights = buildLights(scene);
    const world: World = { scene, stars, set, hide: [...trails.lines, ...lights.all] };
    const rides = buildRides(renderer, world, changed);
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

    let [w, h] = [1, 1];
    /** Where a point is on the screen, and whether a world stands in front of it. */
    const spot = (at: THREE.Vector3): Spot => {
        const toEye = at.clone().sub(camera.position);
        const far = toEye.length();
        toEye.divideScalar(far);
        const behind = (c: THREE.Vector3, r: number) => {
            const v = c.clone().sub(camera.position);
            const along = v.dot(toEye);
            return along > 0 && along < far - r * 0.1 && v.lengthSq() - along * along < r * r * 0.98;
        };
        const hidden = behind(earth.group.position, 1) || behind(moon.group.position, R_MOON);
        const v = at.clone().project(camera);
        return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, seen: !hidden && v.z < 1 };
    };
    /** The whole of it from far off. */
    const map = (p: number) => {
        const on = new THREE.Vector3(through(p, (s) => s.on.x), through(p, (s) => s.on.y), through(p, (s) => s.on.z));
        const far = Math.exp(through(p, (s) => Math.log(s.far)));
        camera.position.copy(flat(through(p, (s) => s.side), through(p, (s) => s.up)).multiplyScalar(far)).add(on);
        camera.lookAt(on);
        stars.position.copy(camera.position);
        set(p, false);
        world.hide.forEach((o) => (o.visible = true));
        trails.draw(p);
        lights.draw(p, craftAt(p));
        renderer.toneMappingExposure = 1 - 0.22 * smooth(0.55, 0.62, p);
        renderer.render(scene, camera);
    };

    return {
        ready: () => earth.ready() && moon.ready() && rides.ready() && landing.ready(),
        resize(width: number, height: number) {
            [w, h] = [width, height];
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            trails.resize(w, h);
            rides.resize(w, h);
            landing.resize(w, h);
            const { x, y } = renderer.getDrawingBufferSize(new THREE.Vector2());
            dissolve.target.setSize(x, y);
        },
        /** Paints one place in the film. Returns how high the craft is over the ground there, in km, in a close view. */
        show({ p, ride, q, left }: Frame) {
            const close = ride || q !== undefined;
            if (!close) return void map(p);
            if (left > 0) {
                renderer.setRenderTarget(dissolve.target);
                map(p);
                renderer.setRenderTarget(null);
            }
            const flown = renderer.toneMappingExposure;
            const high = ride ? rides.draw(ride.i, ride.r) : landing.draw(q!) / 1000;
            renderer.toneMappingExposure = flown;
            if (left > 0) dissolve.lay(renderer, left);
            return high;
        },
        /** Where things are in the far view, for their labels, and how far the craft is from each world. */
        spots(p: number) {
            const here = craftAt(p);
            const m = moon.group.position;
            return {
                craft: spot(here),
                earth: spot(new THREE.Vector3(0, 1, 0)),
                moon: spot(m.clone().add(new THREE.Vector3(0, R_MOON, 0))),
                carrier: spot(lights.carrier.position),
                fromEarth: Math.max(0, here.length() - 1) / KM,
                overMoon: Math.max(0, here.distanceTo(MOON) - R_MOON) / KM,
            };
        },
        /** Draws each part once, unseen: the first time is the slow one. */
        warm() {
            for (const q of [0, 0.3, 0.8, 1]) this.show({ p: 0.95, q, left: 0.5 });
            for (const i of [4, 3, 2, 1, 0]) this.show({ p: 0.5, ride: { i, r: 0.5 }, left: 0.5 });
            for (const p of [0.95, 0.7, 0.5, 0.3, 0.05, 0]) this.show({ p, left: 1 });
        },
        dispose() {
            window.clearInterval(arriving);
            earth.dispose();
            moon.dispose();
            rides.dispose();
            landing.dispose();
            dissolve.dispose();
            lights.dispose();
            scene.traverse((o) => {
                const m = o as THREE.Mesh;
                m.geometry?.dispose();
                if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => q.dispose());
            });
            renderer.dispose();
            renderer.forceContextLoss();
        },
    };
}
