import * as THREE from "three";
import { onBeat } from "@/lib/calm";
import { AXIS_UP, buildDish, buildYard } from "./dish-model";

// The ground station's picture (ground-station.tsx): the dish under its floodlights,
// on a clear canvas so the page's own night is behind it. It turns to whatever it's
// told, the way a heavy thing turns, and draws only while something moves.

type Aim = { az: number; el: number };
const RAD = Math.PI / 180;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const AWAY = 170; // how far off a signal starts, in metres
const CROSSING = 1.15; // seconds

const direction = ({ az, el }: Aim) => new THREE.Vector3(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD));

function glow() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const light = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    light.addColorStop(0, "rgba(255,255,255,1)");
    light.addColorStop(0.16, "rgba(255,255,255,0.75)");
    light.addColorStop(0.42, "rgba(255,255,255,0.16)");
    light.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = light;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
}

function buildLights(scene: THREE.Scene, lamps: THREE.Vector3[], dot: THREE.Texture) {
    // the Moon's, cool and from high on the left
    const moon = new THREE.DirectionalLight(0xbfd2ff, 0.55);
    moon.position.set(-30, 50, 60);
    // two floodlights at its feet and one behind, warm, up into the bowl
    const flood = (x: number, y: number, z: number, strong: number, shadow: boolean) => {
        const l = new THREE.SpotLight(0xffdfb0, strong, 140, 0.62, 0.7, 1.35);
        l.position.set(x, y, z);
        l.target.position.set(0, AXIS_UP + 1, 0);
        l.castShadow = shadow;
        l.shadow.mapSize.set(1024, 1024);
        l.shadow.bias = -0.002;
        l.shadow.camera.near = 8;
        scene.add(l, l.target);
        return l;
    };
    const floods = [flood(27, 1.2, 33, 1050, true), flood(-30, 1.2, 24, 420, false), flood(-8, 1.2, -34, 900, false)];
    scene.add(moon, new THREE.HemisphereLight(0x2b3a55, 0x5c4a30, 0.8));
    const sprite = (at: THREE.Vector3, colour: number, size: number) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        s.position.copy(at);
        s.scale.setScalar(size);
        scene.add(s);
        return s;
    };
    for (const l of lamps) {
        const p = new THREE.PointLight(0xfff0d2, 130, 34, 1.7);
        p.position.copy(l);
        scene.add(p);
        sprite(l, 0xfff1d6, 6.5);
    }
    return { floods, sprite };
}

/** What it sends goes out of the bowl as a beam: waves of light, one after another, soft at its sides and gone a little way up. */
function buildBeam(scene: THREE.Scene) {
    const shape = new THREE.CylinderGeometry(11.5, 8.6, BEAM, 64, 1, true).translate(0, BEAM / 2, 0);
    const light = new THREE.ShaderMaterial({
        uniforms: { t: { value: 0 }, much: { value: 0 } },
        vertexShader: `varying float up; varying float side;
            void main() {
                up = uv.y;
                vec4 at = modelViewMatrix * vec4(position, 1.0);
                side = abs(dot(normalize(normalMatrix * normal), normalize(-at.xyz)));
                gl_Position = projectionMatrix * at;
            }`,
        fragmentShader: `varying float up; varying float side; uniform float t; uniform float much;
            void main() {
                float wave = pow(0.5 + 0.5 * cos(6.2832 * (up * 2.6 - t * 3.2)), 5.0);
                float a = pow(1.0 - up, 1.35) * pow(side, 1.5) * (0.2 + 0.6 * wave) * much;
                gl_FragColor = vec4(0.55, 1.0, 0.92, a);
            }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(shape, light);
    beam.visible = false;
    scene.add(beam);
    return { beam, light };
}
const BEAM = 28; // metres of it drawn
/** The way it points before it's told: ground-station.webp, shown until it's here, is this very view. */
const PARKED: Aim = { az: 205, el: 38 };

export function buildStation(canvas: HTMLCanvasElement, still: boolean, onFirst?: () => void) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(29, 1, 10, 400);
    const dot = glow();
    const dish = buildDish();
    const yard = buildYard();
    scene.add(dish.group, yard.group);
    const { floods, sprite } = buildLights(scene, yard.lamps, dot);
    // (the red lamps an aircraft sees: one on the small mirror)
    const beacon = sprite(new THREE.Vector3(), 0xff3b2e, 2.2);
    const spark = sprite(new THREE.Vector3(), 0x9ff5e6, 5);
    const heard = sprite(new THREE.Vector3(), 0x9ff5e6, 1);
    spark.visible = heard.visible = false;

    const { beam, light } = buildBeam(scene);

    // the graphics card gets it ready on its own time; the page isn't held up for it
    let compiled = false;
    let over = false;
    const begin = () => {
        if (over) return;
        compiled = dirty = true;
    };
    let now: Aim = { ...PARKED };
    let want: Aim = { ...now };
    let speed = { az: 0, el: 0 };
    let dirty = true;
    let signals: { from: THREE.Vector3; at: number; done?: () => void; out?: boolean }[] = [];
    let onArrive: { go: () => void } | null = null;
    const v = new THREE.Vector3();

    const settled = () => Math.abs(wrap(want.az - now.az)) < 0.04 && Math.abs(want.el - now.el) < 0.04 && Math.abs(speed.az) + Math.abs(speed.el) < 0.05;
    /** Turns it on its way: gathering speed and easing off, never faster than 75 degrees a second. */
    const turn = (dt: number) => {
        if (still) {
            now = { ...want };
            return;
        }
        for (const k of ["az", "el"] as const) {
            const short = k === "az" ? wrap(want.az - now.az) : want.el - now.el;
            speed[k] += (short * 7 - speed[k] * 5) * dt;
            speed[k] = Math.max(-75, Math.min(75, speed[k]));
            now[k] += speed[k] * dt;
        }
        if (settled()) {
            now = { ...want };
            speed = { az: 0, el: 0 };
        }
    };
    const showSignals = (t: number) => {
        signals = signals.filter((s) => {
            const over = (t - s.at) / 1000 / CROSSING >= 1.7;
            // (still read out, if no frame was drawn while it arrived)
            if (over) s.done?.();
            return !over;
        });
        const s = signals[0];
        spark.visible = heard.visible = beam.visible = false;
        if (!s) return;
        const f = (t - s.at) / 1000 / CROSSING;
        dish.focus(v);
        if (s.out) return showSending(f);
        if (f < 1) {
            spark.visible = f > 0;
            // (out of the dark, to the bowl, and back to the small mirror)
            const at = dish.middle(new THREE.Vector3());
            spark.position.copy(f < 0.86 ? s.from.clone().lerp(at, Math.max(0, f) / 0.86) : at.lerp(v, (f - 0.86) / 0.14));
            spark.scale.setScalar(3 + 3 * Math.sin(Math.PI * Math.min(1, f)));
            return;
        }
        if (s.done) {
            s.done();
            s.done = undefined;
        }
        heard.visible = true;
        heard.position.copy(v);
        const k = (f - 1) / 0.7;
        heard.scale.setScalar(4 + 16 * k);
        heard.material.opacity = 1 - k;
    };
    /** From the small mirror down into the bowl, and away the way it's pointing. */
    const showSending = (f: number) => {
        const from = dish.middle(new THREE.Vector3());
        const away = direction(now);
        spark.visible = f < 1.25;
        spark.position.copy(f < 0.16 ? v.clone().lerp(from, f / 0.16) : from.clone().addScaledVector(away, AWAY * Math.pow((f - 0.16) / 1.1, 1.9)));
        spark.scale.setScalar(5.5);
        beam.visible = f > 0.1;
        beam.position.copy(from);
        beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), away);
        light.uniforms.t.value = f;
        light.uniforms.much.value = Math.max(0, Math.sin(Math.PI * Math.min(1, (f - 0.1) / 1.5)));
    };
    let painted = false;
    const paint = () => {
        dish.point(now.az, now.el);
        dish.group.updateMatrixWorld(true);
        beacon.position.copy(dish.focus(v)).addScaledVector(direction(now), 3.1);
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, camera);
        if (!painted) {
            painted = true;
            onFirst?.();
        }
    };
    let last = performance.now();
    const moving = () => !settled() || signals.length > 0;
    const step = (t: number) => {
        const dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        if (!compiled) return;
        if (!dirty && !moving()) return;
        const was = settled();
        turn(dt);
        if (!was && settled()) onArrive?.go();
        showSignals(t);
        dirty = moving();
        paint();
    };
    const rest = onBeat(step, () => compiled && moving());
    beam.visible = true; // (so that it's got ready with the rest)
    renderer.compileAsync(scene, camera).then(begin, begin);
    const late = window.setTimeout(begin, 3000); // (and without waiting any longer, if it never says)

    return {
        resize(w: number, h: number) {
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            // (from the south-east, low down; further off in a narrow window, so the whole bowl fits)
            const off = Math.max(1, 1.18 / camera.aspect) * 88;
            camera.position.set(0.42 * off, 7.5, 0.905 * off);
            camera.lookAt(0, 17.6, 0);
            camera.updateProjectionMatrix();
            camera.updateMatrixWorld();
            dirty = true;
        },
        /** Turns to look there; `then` runs once it does. */
        aim(to: Aim, then?: () => void) {
            want = { az: to.az, el: Math.max(6, Math.min(88, to.el)) };
            dirty = true;
            onArrive = then ? { go: () => ((onArrive = null), then()) } : null;
            if (settled() || still) window.setTimeout(() => onArrive?.go(), 0);
        },
        /** A point of light comes in from there and is heard; `done` as it is. */
        signal(from: Aim | THREE.Vector3, done?: () => void) {
            if (still) return void done?.();
            const start = from instanceof THREE.Vector3 ? from : direction(from).multiplyScalar(AWAY).add(new THREE.Vector3(0, AXIS_UP, 0));
            signals.push({ from: start, at: performance.now(), done });
            dirty = true;
        },
        /** Sends something out, the way it's pointing. */
        send() {
            if (still) return;
            signals = [{ from: new THREE.Vector3(), at: performance.now(), out: true }];
            dirty = true;
        },
        /** Something at a spot on the picture (0 to 1 across and down): where that is, a little nearer than the dish so its bowl shows, and which way to look for it. */
        spot(x: number, y: number) {
            const at = new THREE.Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(camera.position.length() * 0.78).add(camera.position);
            const d = at.clone().sub(new THREE.Vector3(0, AXIS_UP, 0)).normalize();
            return { at, aim: { az: (Math.atan2(d.x, -d.z) / RAD + 360) % 360, el: Math.asin(d.y) / RAD } };
        },
        dispose() {
            over = true;
            window.clearTimeout(late);
            rest();
            dish.dispose();
            yard.dispose();
            dot.dispose();
            floods.forEach((f) => f.dispose());
            scene.traverse((o) => {
                const m = o as THREE.Mesh;
                m.geometry?.dispose();
                for (const mat of [m.material ?? []].flat()) mat.dispose();
            });
            renderer.dispose();
            renderer.forceContextLoss();
        },
    };
}
export type Station = ReturnType<typeof buildStation>;
