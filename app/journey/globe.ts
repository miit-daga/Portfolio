import * as THREE from "three";
import { buildEarth } from "@/app/arcade/earth";
import { glowTexture, starPoints } from "@/app/arcade/space";
import { sun } from "@/lib/iss-pass";
import { onGlobe, wayBetween, type Spot } from "@/lib/trip";

// The Earth as it is this minute, with the ways the page came over it (journey.tsx).

const STEPS = 160;
export type Way = {
    /** draws it, from the start, so much of it (0 to 1) */
    draw: (k: number) => void;
    /** puts the pulse so far along it; null, and it's gone */
    pulse: (k: number | null) => void;
};
/** Where it's looked at from: over a point on the ground (not kept to length 1), so far from the Earth's middle. */
export type View = { x: number; y: number; z: number; far: number };
export type Globe = ReturnType<typeof makeGlobe>;

const at = (p: [number, number, number]) => new THREE.Vector3(...p);

/** A way over the ground, thicker the longer it is, since it's seen from farther off. */
function makeWay(a: Spot, b: Spot, colour: number, pulse: THREE.Sprite): Way & { line: THREE.Mesh } {
    const curve = new THREE.CatmullRomCurve3(wayBetween(a, b, 48).map(at));
    const tube = new THREE.TubeGeometry(curve, STEPS, 0.0009 + curve.getLength() * 0.0011, 6);
    const line = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.8 }));
    const whole = tube.index?.count ?? 0;
    tube.setDrawRange(0, 0);
    pulse.visible = false;
    return {
        line,
        draw: (k) => tube.setDrawRange(0, Math.round((whole * k) / 36) * 36),
        pulse(k) {
            pulse.visible = k !== null;
            if (k !== null) curve.getPointAt(Math.max(0, Math.min(1, k)), pulse.position);
        },
    };
}

/** Where it's all drawn: the size of its box, whatever that comes to be. */
function makeStage(box: HTMLElement) {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.domElement.className = "block h-full w-full";
    box.append(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.01, 200);
    const size = () => {
        const [w, h] = [box.clientWidth, box.clientHeight];
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // (the words have the left of a wide screen)
        const wide = w >= 1024;
        camera.setViewOffset(w, h, wide ? -w * 0.17 : 0, 0, w, h);
        camera.updateProjectionMatrix();
    };
    const watch = new ResizeObserver(size);
    watch.observe(box);
    size();
    return { renderer, scene, camera, unwatch: () => watch.disconnect() };
}

export function makeGlobe(box: HTMLElement) {
    const { renderer, scene, camera, unwatch } = makeStage(box);
    let stars = false;
    scene.add(starPoints(90, new THREE.LoadingManager(() => (stars = true))));
    const now = sun(new Date());
    const light = new THREE.Vector3(Math.cos(now.dec) * Math.cos(now.lon), Math.sin(now.dec), -Math.cos(now.dec) * Math.sin(now.lon));
    const earth = buildEarth(renderer, 1, light);
    scene.add(earth.group);
    const glow = glowTexture();
    const trips = new THREE.Group();
    scene.add(trips);

    const spark = (colour: number, size: number) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: colour, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
        s.scale.setScalar(size);
        trips.add(s);
        return s;
    };
    return {
        ready: () => earth.ready() && stars,
        mark: (s: Spot, colour: number) => void spark(colour, 0.055).position.copy(at(onGlobe(s, 0.004))),
        way(a: Spot, b: Spot, colour: number): Way {
            const pulse = spark(0xffffff, 0.09);
            const { line, ...way } = makeWay(a, b, colour, pulse);
            trips.add(line);
            return way;
        },
        /** Takes the ways and the marks off it, for another go. */
        clear() {
            for (const o of [...trips.children]) {
                if (o instanceof THREE.Mesh) o.geometry.dispose();
                if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) o.material.dispose();
                trips.remove(o);
            }
        },
        paint(v: View) {
            const n = Math.hypot(v.x, v.y, v.z) || 1;
            camera.position.set((v.x / n) * v.far, (v.y / n) * v.far, (v.z / n) * v.far);
            camera.lookAt(0, 0, 0);
            earth.update(0);
            earth.earth.rotation.y = 0;
            renderer.render(scene, camera);
        },
        dispose() {
            unwatch();
            earth.dispose();
            glow.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
            renderer.domElement.remove();
        },
    };
}
