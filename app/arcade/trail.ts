import * as THREE from "three";

// Two thin ribbons of light off the ship's wing tips, in its colours: where it
// has just been, fading. Asteroid Run's ship stays put while the field comes at
// it, so there the ribbon is carried back with the field (`shift`).

const POINTS = 26;
const GAP = 0.03; // between a ribbon's points

export function makeTrail(colour: number, width: number) {
    const group = new THREE.Group();
    const c = new THREE.Color(colour);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const sides = [0, 1].map(() => {
        const at = Array.from({ length: POINTS }, () => new THREE.Vector3());
        const pos = new Float32Array(POINTS * 6);
        const col = new Float32Array(POINTS * 6);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
        geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
        const index: number[] = [];
        for (let i = 0; i < POINTS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        geo.setIndex(index);
        for (let i = 0; i < POINTS; i++) {
            const f = Math.pow(1 - i / (POINTS - 1), 1.6) * 0.55;
            for (const k of [0, 1]) col.set([c.r * f, c.g * f, c.b * f], (i * 2 + k) * 3);
        }
        const mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        group.add(mesh);
        return { at, pos, geo };
    });
    let since = 0;
    let fresh = true;
    return {
        group,
        /** Starts again from where the ship is now (a new run). */
        reset() {
            fresh = true;
        },
        update(dt: number, tips: [THREE.Vector3, THREE.Vector3], across: THREE.Vector3, shift = 0) {
            since += dt;
            const push = since >= GAP;
            if (push) since %= GAP;
            sides.forEach((s, k) => {
                if (fresh) s.at.forEach((p) => p.copy(tips[k]));
                if (shift) for (let i = 1; i < POINTS; i++) s.at[i].z += shift;
                if (push) s.at.unshift(s.at.pop()!);
                s.at[0].copy(tips[k]);
                for (let i = 0; i < POINTS; i++) {
                    const p = s.at[i];
                    const w = width * (1 - i / POINTS);
                    s.pos.set([p.x - across.x * w, p.y - across.y * w, p.z - across.z * w, p.x + across.x * w, p.y + across.y * w, p.z + across.z * w], i * 6);
                }
                s.geo.attributes.position.needsUpdate = true;
            });
            fresh = false;
        },
    };
}
