import * as THREE from "three";
import { spaceEnvironment } from "@/app/arcade/space";
import { freeKit, materials } from "./craft-parts";
import { buildSun } from "./landing-scene";
import { toScene, whereAt, type Live } from "./orbits";
import { modelMaker } from "./satellite-models";

/** The picked satellite from close by, over the Earth as it is under it. */
export function buildClose(renderer: THREE.WebGLRenderer, scene: THREE.Scene, sunDir: THREE.Vector3) {
    const kit = materials();
    const make = modelMaker(kit);
    const near = new THREE.Scene();
    const light = buildSun();
    const back = new THREE.HemisphereLight(0x000000, 0xffffff, 0.5);
    const sky = spaceEnvironment(renderer, new THREE.Vector3(0.5, 0.75, 0.45), { dir: new THREE.Vector3(0, -1, 0), colour: new THREE.Color(0.3, 0.36, 0.44), cos: 0.25 });
    near.environment = sky.texture;
    near.environmentIntensity = 1.6;
    near.add(light, light.target, back);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.001, 200);
    let shown: THREE.Object3D | null = null;
    return {
        draw(l: Live, t: number, aspect: number, stars: THREE.Object3D) {
            const [a, b] = [whereAt(l.rec, new Date(t)), whereAt(l.rec, new Date(t + 1000))];
            if (!a || !b) return;
            const at = toScene(a.ecf);
            const out = at.clone().normalize();
            // which way it goes among the stars (one that keeps pace hardly moves over the ground)
            const on = toScene(b.ecf).applyAxisAngle(new THREE.Vector3(0, 1, 0), (1000 / 86_164_000) * Math.PI * 2).sub(at).normalize();
            const across = on.clone().cross(out).normalize();
            const low = Math.exp(-(at.length() - 1) / 0.5);
            // low down, its horizon under it; far out, the whole Earth to one side (away from the corner view)
            const far = out.clone().addScaledVector(across, -0.26).addScaledVector(on, -0.16).normalize();
            const beside = across.clone().multiplyScalar(0.8).addScaledVector(on, -0.55).addScaledVector(out, 0.36).normalize();
            const eye = far.lerp(beside, low).normalize();
            camera.fov = 32 * THREE.MathUtils.clamp(1 / aspect, 1, 1.5);
            camera.aspect = aspect;
            // (its wings level, whichever way it flies)
            camera.up.copy(low > 0.3 ? out : on);
            camera.position.copy(eye);
            camera.lookAt(0, 0, 0);
            camera.near = Math.max(0.0005, (at.length() - 1) * 0.1);
            camera.far = 200;
            camera.position.copy(at);
            camera.updateProjectionMatrix();
            stars.position.copy(at);
            renderer.render(scene, camera);

            const model = make(l.sat);
            if (shown !== model.group) {
                if (shown) near.remove(shown);
                near.add(model.group);
                shown = model.group;
            }
            // its face to the Earth, its wings across the way it goes, turned to the Sun
            model.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, out, across.clone().cross(out)));
            const toSun = sunDir.clone().applyQuaternion(model.group.quaternion.clone().invert());
            model.wings.rotation.x = Math.atan2(-toSun.y, toSun.z);
            Object.assign(light.shadow.camera, { left: -model.off * 0.45, right: model.off * 0.45, top: model.off * 0.45, bottom: -model.off * 0.45, near: 1, far: 120 });
            light.shadow.camera.updateProjectionMatrix();
            light.position.copy(sunDir).multiplyScalar(50);
            // (no sunlight in the Earth's shadow)
            const dark = at.dot(sunDir) < 0 && at.clone().addScaledVector(sunDir, -at.dot(sunDir)).length() < 1;
            light.intensity = dark ? 0.12 : 4.2;
            near.environmentIntensity = dark ? 0.5 : 1.6;
            back.position.copy(out);
            camera.near = Math.max(0.3, model.off * 0.4);
            camera.far = model.off * 3;
            camera.position.copy(eye).multiplyScalar(model.off);
            camera.updateProjectionMatrix();
            renderer.autoClear = false;
            renderer.clearDepth();
            renderer.render(near, camera);
            renderer.autoClear = true;
        },
        dispose() {
            near.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
            freeKit(kit);
            light.dispose();
            sky.dispose();
        },
    };
}
