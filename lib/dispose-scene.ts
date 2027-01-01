import type * as THREE from "three";

/** Gives back what everything in a scene holds: shapes, materials and, if `maps`, the materials' pictures. */
export function disposeScene(scene: THREE.Scene, { maps = true } = {}) {
    scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const mat of [m.material ?? []].flat()) {
            if (maps) (mat as THREE.SpriteMaterial).map?.dispose();
            mat.dispose();
        }
    });
}
