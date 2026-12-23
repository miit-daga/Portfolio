import * as THREE from "three";
import { buildEarth } from "@/app/arcade/earth";
import { starPoints, glowTexture } from "@/app/arcade/space";
import { buildWorld, type WorldKey } from "@/app/arcade/worlds";

// The picture behind components/ui/solar-flight.tsx: one path between Pluto (0)
// and Kolkata at night (1), with the arcade's worlds (their real maps) along it.
// It has no clock of its own: draw(p) paints it at p, so it can play either way.

const EARTH = new THREE.Vector3(0, 0, -300);
const EARTH_R = 10;
const KOLKATA = { lat: 22.57, lon: 88.36 };

// where each world is, how big, and which side the sun is on
const WORLDS: { key: WorldKey; at: [number, number, number]; r: number; sun: [number, number, number]; turn: number }[] = [
    { key: "pluto", at: [8.5, -0.4, 172], r: 3.2, sun: [-0.3, 0.45, 0.85], turn: 0 },
    { key: "neptune", at: [-10, -0.8, 95], r: 5.4, sun: [1, 0.35, 0.55], turn: 0.7 },
    { key: "uranus", at: [12, 0.8, 24], r: 5.6, sun: [-1, 0.4, 0.6], turn: 0.6 },
    { key: "saturn", at: [-9, -1, -58], r: 7, sun: [1, 0.45, 0.5], turn: 0.5 },
    { key: "jupiter", at: [19, -2, -142], r: 13, sun: [-1, 0.25, 0.55], turn: 1.1 },
    { key: "mars", at: [-7.5, 0.4, -204], r: 4.2, sun: [0.9, 0.3, 0.6], turn: 0.8 },
    { key: "moon", at: [5.2, -0.6, -246], r: 2.3, sun: [-0.9, 0.3, 0.7], turn: 0.25 },
];

// Pluto's heart (Tombaugh Regio), turned to face the camera. The half New Horizons
// couldn't photograph, in its long winter night then, is left in the dark
// (planet-pluto-seen.jpg, made from planet-pluto.jpg, where it's a plain fill)
const HEART = { lat: 14, lon: 6, seenFrom: new THREE.Vector3(0.6, 2.2, 190) };

// the camera's way past them, at even steps of p
const PATH = new THREE.CatmullRomCurve3(
    [
        [0.5, 1.8, 197],
        [0.5, 2.2, 184],
        [1.5, 3, 163],
        [3, 3.6, 140],
        [4, 4, 119],
        [3, 3, 92],
        [0, 2.5, 60],
        [-1.5, 3.8, 25],
        [2, 6, 0],
        [6, 5.5, -30],
        [7, 3.5, -62],
        [-1, 1.5, -100],
        [-3, 1, -140],
        [1, 1, -178],
        [2, 0.8, -206],
        [-0.5, 0.6, -238],
        [-0.6, 1.5, -262],
        [0, 3.4, -276],
        [0, 5.6, -283.5],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    "centripetal",
);
// and what it looks at
const LOOK = new THREE.CatmullRomCurve3(
    [
        [4.6, 0, 172],
        [5.4, 0, 170],
        [-1, -0.3, 118],
        [-6.5, -0.3, 95],
        [-7, -0.5, 92],
        [4, 0, 45],
        [10, 0.5, 24],
        [-1, 0, -26],
        [-6, 0, -50],
        [-7, -0.5, -64],
        [4, 0, -110],
        [12, -1, -142],
        [4, 0, -190],
        [-3, 0.3, -212],
        [2, 0, -244],
        [2, 0, -262],
        [0, 0.5, -300],
        [0, 1.6, -300],
        [0, 3.4, -300],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    "centripetal",
);

/** Throws where there's no WebGL. `changed` is called as each picture arrives. */
export function buildFlight(canvas: HTMLCanvasElement, changed: () => void) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0x000000, 1);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 2000);

    const manager = new THREE.LoadingManager(changed, changed);
    const stars = starPoints(900, manager);
    scene.add(stars);

    // a little dust along the way: what gives the flight its speed
    const n = 1550;
    const dust = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
        const r = 5 + Math.random() * 26;
        const a = Math.random() * Math.PI * 2;
        dust.set([Math.cos(a) * r, Math.sin(a) * r * 0.7, 208 - Math.random() * 478], i * 3);
    }
    const dustGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dust, 3));
    const dot = glowTexture();
    const dustMat = new THREE.PointsMaterial({ map: dot, size: 0.16, color: 0xb8c7e6, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    scene.add(new THREE.Points(dustGeo, dustMat));

    const worlds = WORLDS.map((w) => {
        const world = buildWorld(renderer, w.key, w.r, new THREE.Vector3(...w.sun).normalize(), w.key === "pluto" ? "planet-pluto-seen.jpg" : undefined);
        world.group.position.set(...w.at);
        scene.add(world.group);
        const globe = world.group.children[0];
        if (w.key === "pluto") {
            globe.rotation.y = 0;
            // (its thin haze barely shows, or the dark side looks like glass)
            ((globe as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uAir.value.w = 0.07;
            const [la, lo] = [THREE.MathUtils.degToRad(HEART.lat), THREE.MathUtils.degToRad(HEART.lon)];
            const facing = (to: THREE.Vector3) => {
                const side = new THREE.Vector3(0, 1, 0).cross(to).normalize();
                return new THREE.Matrix4().makeBasis(side, to.clone().cross(side), to);
            };
            const heart = new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo));
            const eyeward = HEART.seenFrom.clone().sub(world.group.position).normalize();
            world.group.quaternion.setFromRotationMatrix(facing(eyeward).multiply(facing(heart).invert()));
        }
        return { ...w, world, globe, from: globe.rotation.y };
    });

    // The Earth, India toward us, just after sunset there
    const earth = buildEarth(renderer, EARTH_R, new THREE.Vector3(-1, 0.12, -0.42).normalize(), true);
    earth.group.position.copy(EARTH);
    const lon = THREE.MathUtils.degToRad(KOLKATA.lon);
    const lat = THREE.MathUtils.degToRad(KOLKATA.lat);
    const facing = -Math.PI / 2 - lon;
    scene.add(earth.group);
    const home = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)).multiplyScalar(EARTH_R * 1.002);

    // painted again as the maps arrive, until all are in (or it's been long enough)
    let looks = 0;
    const arriving = window.setInterval(() => {
        changed();
        if (++looks > 100 || (earth.ready() && worlds.every((x) => x.world.ready()))) window.clearInterval(arriving);
    }, 250);

    const eye = new THREE.Vector3();
    const to = new THREE.Vector3();
    const spot = new THREE.Vector3();
    let w = 1;
    let h = 1;
    return {
        /** The Earth, where the flight begins, is in. */
        begun: () => earth.ready(),
        /** ...and every other world. */
        ready: () => earth.ready() && worlds.every((x) => x.world.ready()),
        resize(width: number, height: number) {
            w = width;
            h = height;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        },
        /** Paints the flight at p; returns where Kolkata is on the screen, in pixels. */
        draw(p: number) {
            PATH.getPoint(p, eye);
            LOOK.getPoint(p, to);
            // (the outer worlds are pale: a little less light on them than on the Earth)
            renderer.toneMappingExposure = 0.66 + 0.34 * THREE.MathUtils.smoothstep(p, 0.856, 0.923);
            camera.position.copy(eye);
            camera.lookAt(to);
            stars.position.copy(eye);
            for (const x of worlds) {
                x.globe.rotation.y = x.from + p * x.turn * 7.2;
                // (behind the camera: not drawn; the rest stay, smaller and smaller, in a line toward home)
                const ahead = eye.z - x.at[2];
                x.world.group.visible = ahead > -x.r * 2.5;
            }
            earth.earth.rotation.y = facing + (1 - p) * 2.88;
            earth.update(0);
            renderer.render(scene, camera);
            spot.copy(home).applyAxisAngle(THREE.Object3D.DEFAULT_UP, earth.earth.rotation.y).add(EARTH).project(camera);
            return { x: ((spot.x + 1) / 2) * w, y: ((1 - spot.y) / 2) * h };
        },
        /** Draws each world once, unseen: the first time is the slow one, and would show as a stutter. */
        warm() {
            for (const p of [0.02, 0.1, 0.22, 0.36, 0.5, 0.62, 0.75, 0.84, 1]) this.draw(p);
        },
        dispose() {
            window.clearInterval(arriving);
            worlds.forEach((x) => x.world.dispose());
            earth.dispose();
            scene.traverse((o) => {
                const m = o as THREE.Mesh;
                m.geometry?.dispose();
                if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => q.dispose());
            });
            dot.dispose();
            renderer.dispose();
            renderer.forceContextLoss(); // (its graphics memory back now, not whenever the browser gets to it)
        },
    };
}
