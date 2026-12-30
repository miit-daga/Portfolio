import * as THREE from "three";
import { glowTexture, spaceEnvironment, starPoints } from "@/app/arcade/space";
import { freeKit, materials } from "./craft-parts";
import { BRAKED, DOWN, heightAt, leanAt, secondsAt, smoothly, togoAt } from "./descent";
import { buildGround, curve, GROUND_SUN } from "./ground";
import { buildVikram } from "./vikram";

// The last act of ./moon-flight.tsx: Vikram from close by, over the real ground
// (./ground.ts), down the way it flew (./descent.ts). Like the flight before it,
// draw(q) paints it at q, 0 to 1, and it has no clock of its own.

const RAD = Math.PI / 180;
const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

// The camera goes with it: from which side (degrees round from behind, to its right),
// how high and how far off, and how far it has stopped following and waits on the ground
const side = smoothly([[0, 14], [0.14, 20], [0.3, 34], [0.42, 58], [0.54, 96], [0.68, 122], [0.82, 112], [1, 78]]);
const up = smoothly([[0, 24], [0.14, 17], [0.29, 9], [0.4, 40], [0.53, 74], [0.6, 73], [0.72, 27], [0.83, 15], [0.91, 11], [1, 15]]);
const off = smoothly([[0, 13], [0.14, 11], [0.3, 10], [0.42, 14], [0.55, 17], [0.72, 14], [0.86, 11.5], [1, 9.6]]);
const waits = smoothly([[0, 0], [0.7, 0], [0.88, 1], [1, 1]]);
const MIDDLE = 1.35; // its own middle, over its feet

function buildDust() {
    const n = 2600;
    const seeds = new Float32Array(n * 4).map(() => Math.random());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
    const uniforms = { uTime: { value: 0 }, uMuch: { value: 0 }, uScale: { value: 1 } };
    // With no air to billow in, it flies straight out, low over the ground
    const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */ `
            attribute vec4 seed;
            uniform float uTime;
            uniform float uMuch;
            uniform float uScale;
            varying float vA;
            void main() {
                float age = fract(seed.x + uTime * (0.28 + 0.2 * seed.y));
                float r = 0.5 + age * (9.0 + 26.0 * seed.y);
                float a = seed.z * 6.28318;
                vec3 at = vec3(cos(a) * r, 0.03 + r * tan(0.015 + 0.11 * seed.w * seed.w), sin(a) * r);
                vA = uMuch * smoothstep(0.0, 0.06, age) * pow(1.0 - age, 1.5) * 0.32;
                vec4 mv = modelViewMatrix * vec4(at, 1.0);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = min(uScale * mix(0.35, 2.1, age) / max(0.6, -mv.z), 260.0);
            }`,
        fragmentShader: /* glsl */ `
            varying float vA;
            void main() {
                vec2 p = gl_PointCoord - 0.5;
                float a = smoothstep(0.25, 0.0, dot(p, p)) * vA;
                if (a < 0.002) discard;
                gl_FragColor = vec4(vec3(0.62, 0.6, 0.565), a);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return { points, uniforms };
}

/** Sunlight on a spacecraft, with its shadows. */
export function buildSun() {
    const sun = new THREE.DirectionalLight(0xfff6e8, 4.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.012;
    // (its shadow falls straight down the Sun's own line, so however far off, it's in this same small square)
    Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 900 });
    return sun;
}

/** Points the camera at Vikram, standing at `feet`, from where it should be `q` of the way through; never under the ground. */
function aim(camera: THREE.PerspectiveCamera, feet: THREE.Vector3, q: number, ground: (x: number, z: number) => number) {
    const [a, e, d, k] = [side(q) * RAD, up(q) * RAD, off(q), waits(q)];
    const look = feet.clone();
    look.y += MIDDLE;
    const from = look.clone().multiplyScalar(1 - k);
    from.x += Math.sin(a) * Math.cos(e) * d;
    from.y += MIDDLE * k + Math.sin(e) * d;
    from.z += Math.cos(a) * Math.cos(e) * d;
    from.y = Math.max(from.y, ground(from.x, from.z) - curve(from.x, from.z) + 0.7);
    camera.position.copy(from);
    camera.lookAt(look);
    camera.near = THREE.MathUtils.lerp(Math.max(1, d - 6), 0.4, k);
}

export function buildLanding(renderer: THREE.WebGLRenderer, changed: () => void) {
    let loaded = false;
    const manager = new THREE.LoadingManager(() => {
        loaded = true;
        changed();
    });
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 1, 300_000);
    const stars = starPoints(150_000, manager);
    const ground = buildGround(renderer, manager);
    const [kit, dot] = [materials(), glowTexture()];
    const vikram = buildVikram(kit, dot);
    const dust = buildDust();
    const sun = buildSun();
    // what its foil has to reflect: the black sky, the Sun, and the lit Moon below
    const around = spaceEnvironment(renderer, GROUND_SUN, { dir: new THREE.Vector3(0, -1, 0), colour: new THREE.Color(0.2, 0.195, 0.185), cos: 0.02 });
    scene.environment = around.texture;
    scene.environmentIntensity = 1.25;
    scene.add(stars, ground.mesh, vikram.group, dust.points, sun, sun.target, new THREE.HemisphereLight(0x000000, 0x8d8a84, 0.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    let [w, h, aside] = [1, 1, 0];

    const place = (t: number) => {
        const z = togoAt(t);
        const y = heightAt(t) - curve(0, z);
        vikram.group.position.set(0, y, z);
        vikram.group.rotation.x = leanAt(t) * RAD;
        sun.target.position.set(0, y + 1.2, z);
        sun.position.copy(GROUND_SUN).multiplyScalar(14).add(sun.target.position);
        return y;
    };

    return {
        ready: () => loaded,
        /** `words`: there are words at the left, for it to fly clear of (further over in a narrow window). */
        resize(width: number, height: number, words = true) {
            [w, h] = [width, height];
            aside = words ? w * 0.13 + Math.max(0, 1400 - w) * 0.2 : 0;
            camera.aspect = w / h;
            const metre = (h * renderer.getPixelRatio()) / 2 / Math.tan((camera.fov / 2) * RAD); // in pixels, a metre away
            dust.uniforms.uScale.value = metre;
            ground.pixel(1 / metre);
        },
        draw(q: number) {
            const t = secondsAt(q);
            const high = heightAt(t);
            place(t);
            aim(camera, vikram.group.position, q, ground.height);
            camera.setViewOffset(w, h, -aside, -h * 0.02, w, h);
            stars.position.copy(camera.position);
            const on = t < DOWN ? 1 : 0;
            const swept = 1 - smooth(2, 18, high);
            // (two of its engines go off at the first hover)
            vikram.burn(1 - smooth(BRAKED, BRAKED + 6, t), on);
            ground.mark(smooth(0.4, 0.46, q) * (1 - smooth(0.62, 0.7, q)) * 0.85, 1 - smooth(0, 3, high));
            dust.uniforms.uTime.value = t * 0.55;
            dust.uniforms.uMuch.value = swept * (t < DOWN ? 1 : Math.max(0, 1 - (t - DOWN) / 5));
            dust.points.visible = swept > 0.001;
            renderer.toneMappingExposure = 1;
            renderer.render(scene, camera);
            return high;
        },
        dispose() {
            ground.dispose();
            freeKit(kit);
            dot.dispose();
            around.dispose();
            sun.dispose();
            scene.traverse((o) => {
                const m = o as THREE.Mesh;
                m.geometry?.dispose();
                if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => q.dispose());
            });
        },
    };
}
