import * as THREE from "three";
import { glowTexture, loadTexture, spaceEnvironment } from "@/app/arcade/space";
import { freeKit, materials } from "./craft-parts";
import { buildModule, buildRocket } from "./crafts";
import { flat, KM, MOON, PAD, PAD_DEG, R_MOON, roundEarth, roundMoon, smooth, sunAtEarth, sunAtMoon } from "./flight-path";
import { buildSun } from "./landing-scene";

// Five moments of ./moon-flight.tsx from beside the craft: the climb, a burn low over
// the Earth, the coast, the braking at the Moon, and Vikram letting go. The worlds
// behind it are the flight's own, seen from where it really was; near the ground they
// get closer pictures: the Earth as satellites photographed it on those very days
// (NASA EOSDIS GIBS: Suomi NPP on 14 July 2023, NOAA-20 on the 18th), the Moon from
// LROC's map.

const RAD = Math.PI / 180;
const mix = THREE.MathUtils.lerp;
const EARTH = new THREE.Vector3();
/** A place on the Earth or the Moon, `high` of its own radii from its middle. */
const overEarth = (lat: number, lon: number, high: number) => flat(lon + PAD_DEG - PAD.lon, lat).multiplyScalar(high);

type Swing = [number, number]; // from its start to its end
type Ride = {
    /** when it is, for the Sun and the Moon's place */
    p: number;
    at: (r: number) => THREE.Vector3;
    round: "earth" | "moon";
    rocket?: boolean;
    /** which way it's pushed: on along its way, or back, and how far tipped up from it */
    push: 1 | -1;
    tip: number;
    burn: number;
    /** the camera: degrees round from behind it, up from level, metres off, and its lens */
    side: Swing;
    up: Swing;
    off: Swing;
    lens: number;
    /** how far its ramp side is turned from the camera, in degrees */
    turn: number;
    /** standing upright, with the world it left behind it, `up` degrees round from the middle */
    adrift?: boolean;
};
export const RIDES: Ride[] = [
    // three minutes and a quarter up, 115 km: the nose cone goes
    { p: 0.05, at: (r) => overEarth(mix(13.1, 13, r), mix(82.7, 83, r), 1 + mix(114, 121, r) * KM), round: "earth", rocket: true, push: 1, tip: 20, burn: 1, side: [148, 118], up: [21, 13], off: [98, 84], lens: 36, turn: 0 },
    // the third burn, 230 km up over Borneo
    { p: 0.2, at: (r) => roundEarth(228, 51400, mix(-0.0006, 0.0003, r)), round: "earth", push: 1, tip: 0, burn: 1, side: [102, 66], up: [15, 8], off: [13, 11], lens: 36, turn: 34 },
    // on the way across, the Earth falling behind
    { p: 0.45, at: (r) => roundEarth(288, 369328, mix(0.026, 0.034, r)), round: "earth", push: 1, tip: 0, burn: 0, side: [0, 0], up: [-15, -19], off: [15, 13], lens: 30, turn: 42, adrift: true },
    // braking for the Moon, engine first, over Mare Imbrium
    { p: 0.602, at: (r) => roundMoon(164, 18074, mix(-0.0085, -0.0058, r), 0), round: "moon", push: -1, tip: 0, burn: 1, side: [112, 74], up: [38, 27], off: [13, 11], lens: 40, turn: -30 },
    // Vikram lets go, in the low morning light
    { p: 0.86, at: (r) => roundMoon(153, 163, mix(-0.028, -0.006, r)), round: "moon", push: 1, tip: 0, burn: 0, side: [52, 24], up: [24, 17], off: [13, 15], lens: 36, turn: 20 },
];

type Box = [west: number, south: number, east: number, north: number];
/** A closer picture of part of a world, laid just over it and fading in from its edges. */
function buildPatch(map: THREE.Texture, [west, south, east, north]: Box, on: "earth" | "moon", lift: number, sun: THREE.Vector3) {
    const n = 72;
    const at: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= n; j++) {
        for (let i = 0; i <= n; i++) {
            const [u, v] = [i / n, j / n];
            const [lon, lat] = [mix(west, east, u), mix(south, north, v)];
            at.push(...flat(on === "earth" ? lon + PAD_DEG - PAD.lon : lon + 180, lat).toArray());
            uv.push(u, v);
            if (i < n && j < n) {
                const k = j * (n + 1) + i;
                index.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1);
            }
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    const earth = on === "earth";
    const mat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: map }, uSun: { value: sun }, uEarth: { value: earth ? 1 : 0 } },
        vertexShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: /* glsl */ `
            uniform sampler2D uMap;
            uniform vec3 uSun;
            uniform float uEarth;
            varying vec2 vUv;
            varying vec3 vN;
            varying vec3 vW;
            void main() {
                vec3 N = normalize(vN);
                float high = dot(N, normalize(uSun));
                float level = 1.0 - max(dot(N, normalize(cameraPosition - vW)), 0.0);
                vec3 col = texture2D(uMap, vUv).rgb;
                // (the Earth's was taken with the Sun high, the Moon's with it lower: only how
                // high it is now is put on them, its colour warming as it sinks)
                vec3 earth = col * 1.25 * smoothstep(-0.12, 0.55, high) * mix(vec3(1.0, 0.72, 0.5), vec3(1.0), smoothstep(0.0, 0.35, high));
                earth = mix(earth, vec3(0.34, 0.55, 0.95) * smoothstep(-0.1, 0.4, high), 0.07 + 0.8 * pow(level, 9.0));
                vec3 moon = col * vec3(1.03, 1.0, 0.96) * 4.6 * smoothstep(-0.02, 0.62, high);
                vec2 e = min(vUv, 1.0 - vUv);
                gl_FragColor = vec4(mix(moon, earth, uEarth), smoothstep(0.0, 0.16, min(e.x, e.y)));
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.scale.setScalar((earth ? 1 : R_MOON) * (1 + lift));
    if (!earth) mesh.position.copy(MOON);
    return mesh;
}

/** The flight's own scene and what's in it that a ride turns off, or sets for itself. */
export type World = { scene: THREE.Scene; stars: THREE.Object3D; hide: THREE.Object3D[]; set: (p: number, near: boolean) => void };

export function buildRides(renderer: THREE.WebGLRenderer, world: World, changed: () => void) {
    let loaded = false;
    const loader = new THREE.TextureLoader(
        new THREE.LoadingManager(() => {
            loaded = true;
            changed();
        }),
    );
    const picture = (name: string) => loadTexture(renderer, loader, `isro/${name}.webp`);
    const suns = RIDES.map((d) => (d.round === "earth" ? sunAtEarth(d.p) : sunAtMoon(d.p)).normalize());
    const patches: [number, THREE.Mesh][] = [
        [0, buildPatch(picture("climb-far"), [62, 0, 102, 30], "earth", 0.0004, suns[0])],
        [0, buildPatch(picture("climb-near"), [78, 9.5, 86, 16.5], "earth", 0.0007, suns[0])],
        [1, buildPatch(picture("burn-far"), [98, -28, 142, 14], "earth", 0.0004, suns[1])],
        [1, buildPatch(picture("burn-near"), [112, -10, 126, 4], "earth", 0.0007, suns[1])],
        [3, buildPatch(picture("over-imbrium"), [-45, -20, 45, 70], "moon", 0.0006, suns[3])],
        [4, buildPatch(picture("over-nectaris"), [15, -40, 75, 20], "moon", 0.0006, suns[4])],
    ];
    patches.forEach(([, m], i) => {
        m.renderOrder = 1 + (i % 2);
        m.visible = false;
        world.scene.add(m);
    });

    const [kit, dot] = [materials(), glowTexture()];
    const rocket = buildRocket(kit, dot);
    const craft = buildModule(kit, dot);
    const near = new THREE.Scene();
    const sun = buildSun();
    const back = new THREE.HemisphereLight(0x000000, 0xffffff, 1);
    near.add(rocket.group, craft.group, sun, sun.target, back);
    // what the foil reflects, at each: the Sun, and the world below
    const skies = RIDES.map((d, i) => {
        const at = d.at(0.5).sub(d.round === "earth" ? EARTH : MOON);
        const size = d.round === "earth" ? 1 : R_MOON;
        const lit = 0.25 + 0.75 * Math.max(0, at.clone().normalize().dot(suns[i]));
        const colour = d.round === "earth" ? new THREE.Color(0.42, 0.5, 0.62) : new THREE.Color(0.24, 0.235, 0.225);
        return spaceEnvironment(renderer, suns[i], { dir: at.clone().negate(), colour: colour.multiplyScalar(lit), cos: Math.cos(Math.asin(Math.min(1, size / at.length()))) });
    });

    const camera = new THREE.PerspectiveCamera(36, 1, 0.002, 3000);
    let [w, h] = [1, 1];
    const NORTH = new THREE.Vector3(0, 1, 0);
    /** Where the camera is from the craft, and which way the craft points, `r` of the way through. */
    const aim = (d: Ride, r: number) => {
        const at = d.at(r);
        const on = d.at(r + 0.02).sub(d.at(r - 0.02)).normalize();
        const out = at.clone().sub(d.round === "earth" ? EARTH : MOON).normalize();
        const [a, e, off] = [d.side, d.up, d.off].map(([from, to]) => mix(from, to, r));
        const right = on.clone().cross(out).normalize();
        const level = out.clone().cross(right);
        const eye = d.adrift
            ? out.clone().applyAxisAngle(NORTH, e * RAD).addScaledVector(NORTH, 0.1).normalize()
            : level.multiplyScalar(-Math.cos(a * RAD)).addScaledVector(right, Math.sin(a * RAD)).multiplyScalar(Math.cos(e * RAD)).addScaledVector(out, Math.sin(e * RAD)).normalize();
        const high = d.adrift ? NORTH : out;
        camera.fov = d.lens;
        camera.up.copy(high);
        camera.position.copy(eye);
        camera.lookAt(0, 0, 0);
        camera.aspect = w / h;
        camera.setViewOffset(w, h, -w * 0.12 - Math.max(0, 1400 - w) * 0.2, -h * 0.01, w, h);
        // its nose, and then its ramp side to the camera, a little turned away
        const y = d.adrift ? NORTH.clone().addScaledVector(eye, 0.35).addScaledVector(on.clone().cross(NORTH), 0.3).normalize() : on.multiplyScalar(d.push * Math.cos(d.tip * RAD)).addScaledVector(out, Math.sin(d.tip * RAD)).normalize();
        const x = eye.clone().addScaledVector(y, -eye.dot(y)).normalize().applyAxisAngle(y, d.turn * RAD);
        const points = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
        return { at, eye, off, points, out };
    };

    return {
        ready: () => loaded,
        resize(width: number, height: number) {
            [w, h] = [width, height];
        },
        /** Ride `i`, `r` of the way through it (0 to 1). Returns how high the craft is, in km. */
        draw(i: number, r: number) {
            const d = RIDES[i];
            const { at, eye, off, points, out } = aim(d, r);
            // the worlds, from where the craft is
            world.set(d.p, d.round === "earth");
            world.hide.forEach((o) => (o.visible = false));
            patches.forEach(([of, m]) => (m.visible = of === i));
            camera.near = 0.002;
            camera.far = 3000;
            camera.position.copy(at);
            camera.updateProjectionMatrix();
            world.stars.position.copy(at);
            renderer.toneMappingExposure = 1;
            renderer.render(world.scene, camera);
            patches.forEach(([, m]) => (m.visible = false));
            // and the craft itself over them, in metres
            const model = d.rocket ? rocket : craft;
            rocket.group.visible = !!d.rocket;
            craft.group.visible = !d.rocket;
            model.group.quaternion.copy(points);
            model.burn(d.burn);
            if (d.rocket) rocket.open(smooth(0.18, 1, r));
            craft.part(i === 4 ? smooth(0.3, 1, r) * 5 : 0);
            const size = d.rocket ? 26 : 5;
            Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: size * 8 });
            sun.shadow.camera.updateProjectionMatrix();
            sun.position.copy(suns[i]).multiplyScalar(size * 4);
            back.position.copy(out);
            back.intensity = d.round === "earth" && i < 2 ? 0.9 : i === 2 ? 0.8 : 0.45;
            near.environment = skies[i].texture;
            near.environmentIntensity = i === 2 ? 5 : 1.5;
            camera.near = Math.max(0.5, off - size * 2.4);
            camera.far = 900;
            camera.position.copy(eye).multiplyScalar(off);
            camera.updateProjectionMatrix();
            renderer.autoClear = false;
            renderer.clearDepth();
            renderer.render(near, camera);
            renderer.autoClear = true;
            return (at.distanceTo(d.round === "earth" ? EARTH : MOON) - (d.round === "earth" ? 1 : R_MOON)) / KM;
        },
        dispose() {
            rocket.dispose();
            freeKit(kit);
            dot.dispose();
            sun.dispose();
            skies.forEach((s) => s.dispose());
            patches.forEach(([, m]) => (m.material as THREE.ShaderMaterial).uniforms.uMap.value.dispose());
            near.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        },
    };
}
