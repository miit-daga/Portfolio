import * as THREE from "three";
import { normalMap, perlin } from "@/app/arcade/space";

// What the ISRO page's spacecraft are made of (./vikram.ts, ./crafts.ts): foil,
// solar cells, metal, struts, and engines with what shows of their flames where
// there's no air. Metres.

export type V3 = [number, number, number];
export const v = (p: V3) => new THREE.Vector3(...p);

/** Crinkled foil: flat facets meeting at sharp folds, in two sizes. */
function crinkles() {
    const size = 256;
    const noise = perlin(23);
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const at = (n: number, z: number) => Math.abs(noise((x / size) * n, (y / size) * n, z, n));
            h[y * size + x] = at(6, 0.3) + at(14, 4.1) * 0.5 + at(30, 9.7) * 0.18;
        }
    }
    return normalMap(h, size, 9);
}

export function drawn(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
    const c = document.createElement("canvas");
    [c.width, c.height] = [w, h];
    draw(c.getContext("2d")!);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
}
/** Solar cells: rows of near-black tiles with thin bright lines between. */
export const cells = () =>
    drawn(512, 352, (g) => {
        g.fillStyle = "#3a3126";
        g.fillRect(0, 0, 512, 352);
        for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 16; x++) {
                g.fillStyle = (x * 7 + y * 3) % 5 ? "#0b1020" : "#0e1428";
                g.fillRect(x * 32 + 1.5, y * 44 + 1.5, 29, 41);
                g.fillStyle = "rgba(150,160,190,0.28)";
                g.fillRect(x * 32 + 10, y * 44 + 2, 1, 40);
                g.fillRect(x * 32 + 21, y * 44 + 2, 1, 40);
            }
        }
    });
/** The ramp, folded up: black, with the chequered marks its cameras measure by. */
const ramp = () =>
    drawn(256, 448, (g) => {
        g.fillStyle = "#15120f";
        g.fillRect(0, 0, 256, 448);
        g.strokeStyle = "#4a4036";
        g.lineWidth = 5;
        g.strokeRect(20, 6, 216, 436);
        const board = (x: number, y: number, n: number, rows: number) => {
            for (let j = 0; j < rows; j++) {
                for (let i = 0; i < n; i++) {
                    g.fillStyle = (i + j) % 2 ? "#e9e6df" : "#0c0b0a";
                    g.fillRect(x + i * 14, y + j * 14, 14, 14);
                }
            }
        };
        board(86, 34, 6, 5);
        board(58, 356, 10, 4);
    });
const flag = () =>
    drawn(180, 120, (g) => {
        ["#ff9933", "#ffffff", "#138808"].forEach((c, i) => {
            g.fillStyle = c;
            g.fillRect(0, i * 40, 180, 40);
        });
        g.strokeStyle = g.fillStyle = "#000080";
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(90, 60, 17, 0, Math.PI * 2);
        g.stroke();
        g.lineWidth = 1;
        for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            g.beginPath();
            g.moveTo(90, 60);
            g.lineTo(90 + Math.cos(a) * 17, 60 + Math.sin(a) * 17);
            g.stroke();
        }
    });

export function materials() {
    const folds = crinkles();
    const metal = (color: number, roughness: number, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, ...more });
    return {
        foil: metal(0xf0bb4c, 0.42, { normalMap: folds, normalScale: new THREE.Vector2(0.75, 0.75) }),
        copper: metal(0xc08e5c, 0.48),
        silver: metal(0xc9ccd2, 0.4),
        dark: metal(0x55565c, 0.5, { side: THREE.DoubleSide }),
        white: new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.65 }),
        shell: new THREE.MeshStandardMaterial({ color: 0xdedcd6, roughness: 0.55, side: THREE.DoubleSide }),
        black: new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.6 }),
        cells: new THREE.MeshStandardMaterial({ map: cells(), roughness: 0.28, metalness: 0.35 }),
        ramp: new THREE.MeshStandardMaterial({ map: ramp(), roughness: 0.6 }),
        flag: new THREE.MeshStandardMaterial({ map: flag(), roughness: 0.7 }),
    };
}
export type Kit = ReturnType<typeof materials>;

/** A point of light, the same size however far off it is. */
export function pointOfLight(scene: THREE.Scene, map: THREE.Texture, color: number, size: number) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    s.scale.setScalar(size);
    scene.add(s);
    return s;
}
/** A loading manager, whether all of it is in, and `changed` called when it is. */
export function arrival(changed: () => void) {
    let loaded = false;
    const manager = new THREE.LoadingManager(() => {
        loaded = true;
        changed();
    });
    return { manager, ready: () => loaded };
}
export function rod(a: V3, b: V3, thick: number, mat: THREE.Material) {
    const [from, to] = [v(a), v(b)];
    const m = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, from.distanceTo(to), 12), mat);
    m.position.copy(from).lerp(to, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    return m;
}
export function drum(top: number, bottom: number, high: number, at: V3, mat: THREE.Material, sides = 48) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, high, sides), mat);
    m.position.set(...at);
    return m;
}
export function box(size: V3, at: V3, mat: THREE.Material) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    m.position.set(...at);
    return m;
}

const flameShader = {
    vertexShader: /* glsl */ `
        varying float vDown;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
            vDown = 1.0 - uv.y;
            vec4 at = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal);
            vV = normalize(-at.xyz);
            gl_Position = projectionMatrix * at;
        }`,
    fragmentShader: /* glsl */ `
        uniform float uPower;
        varying float vDown;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
            float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
            vec3 col = mix(vec3(1.0, 0.72, 0.5), vec3(0.42, 0.5, 1.0), smoothstep(0.0, 0.4, vDown));
            gl_FragColor = vec4(col * core * pow(1.0 - vDown, 3.0) * 0.26 * uPower, 1.0);
        }`,
};

type Flame = { from: number; to: number; long: number; strength?: number };
/** What little shows of a flame with no air round it: `from` wide at the bell, `to` wide where it's gone. Its top is at 0. */
export function flame({ from, to, long, strength = 1 }: Flame) {
    const uniforms = { uPower: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ ...flameShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(from, to, long, 40, 14, true).translate(0, -long / 2, 0), mat);
    return {
        cone,
        burn(power: number) {
            uniforms.uPower.value = power * strength;
            cone.visible = power > 0.001;
        },
    };
}

/** An engine at `at`, `size` times one of Vikram's: its bell, its flame, and the glow in its mouth. */
export function engine(kit: Kit, dot: THREE.Texture, at: V3, size = 1) {
    const all = new THREE.Group();
    const profile = [[0.05, 0], [0.055, -0.05], [0.09, -0.16], [0.13, -0.28], [0.155, -0.4]].map(([x, y]) => new THREE.Vector2(x, y));
    const bell = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), kit.dark);
    bell.castShadow = true;
    const jet = flame({ from: 0.13, to: 0.62, long: 2.6 });
    jet.cone.position.y = -0.38;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffb27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.y = -0.38;
    glow.scale.setScalar(0.6);
    all.add(bell, jet.cone, glow);
    all.position.set(...at);
    all.scale.setScalar(size);
    return {
        all,
        burn(power: number) {
            jet.burn(power);
            glow.visible = power > 0.001;
            glow.material.opacity = power * 0.8;
        },
    };
}

/** Every part of it throws a shadow and takes one. */
export function shaded(group: THREE.Object3D) {
    group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && !(m.material as THREE.ShaderMaterial).isShaderMaterial) m.castShadow = m.receiveShadow = true;
    });
    return group;
}

/** The kit's own pictures (what's made of it goes with its scene). */
export function freeKit(kit: Kit) {
    for (const m of Object.values(kit)) {
        m.map?.dispose();
        m.normalMap?.dispose();
        m.dispose();
    }
}
