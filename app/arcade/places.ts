import * as THREE from "three";
import { fbm, glowTexture, perlin, rockGeometry, rockMaterial } from "./space";
import { CAVE, type PlaceKind } from "./flight-sim";

// Free flight's places to find, drawn: a lost Voyager, a derelict station and
// an ice cave through a giant rock. Each lies along its own y axis (the game
// turns that to where the flight has it), and is built only when it's first
// needed. None has a lamp of its own: a light that appears with it would have
// every rock's shader built again, just then. Where they're solid is the flight's (flight-sim.ts).

export type Built = { group: THREE.Group; update: (now: number, dt: number) => void };

const UP = new THREE.Vector3(0, 1, 0);
const std = (color: number, roughness = 0.6, metalness = 0.3, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
const mesh = (g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
};
/** A thin strut from one point to another. */
const strut = (g: THREE.Object3D, mat: THREE.Material, a: [number, number, number], b: [number, number, number], r = 0.04) => {
    const from = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(from);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), mat);
    m.position.copy(from).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(UP, d.normalize());
    g.add(m);
};

// The dish 3.7 m across on its ten-sided bus, the golden record on one side of
// it, and the three booms: instruments, power, and the long magnetometer
function voyager(): Built {
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);
    const white = std(0xe9e7e0, 0.55, 0.05, { side: THREE.DoubleSide });
    const dark = std(0x23262c, 0.6, 0.5);
    const gold = std(0xe2ab3c, 0.25, 0.9, { emissive: 0x7a4d08, emissiveIntensity: 0.35 });
    const metal = std(0xa9adb5, 0.4, 0.8);
    const profile = Array.from({ length: 15 }, (_, i) => new THREE.Vector2((i / 14) * 2.5, (i / 14) ** 2 * 0.75));
    mesh(body, new THREE.LatheGeometry(profile, 56), white, 0, 0.35, 0);
    mesh(body, new THREE.ConeGeometry(0.34, 0.5, 20), white, 0, 1.55, 0).rotation.x = Math.PI;
    for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        strut(body, metal, [Math.cos(a) * 1.5, 0.65, Math.sin(a) * 1.5], [Math.cos(a) * 0.2, 1.5, Math.sin(a) * 0.2], 0.03);
    }
    mesh(body, new THREE.CylinderGeometry(0.95, 0.95, 0.5, 10), dark, 0, 0, 0);
    // the record
    const disc = mesh(body, new THREE.CylinderGeometry(0.34, 0.34, 0.05, 36), gold, 0, 0, 0.95);
    disc.rotation.x = Math.PI / 2;
    // the instruments' boom, and the power units' opposite
    strut(body, metal, [0.9, 0, 0], [4, -0.3, 0], 0.07);
    mesh(body, new THREE.BoxGeometry(0.7, 0.5, 0.5), dark, 4.2, -0.3, 0);
    mesh(body, new THREE.CylinderGeometry(0.2, 0.2, 0.6, 16), metal, 4.3, 0.2, 0.3);
    strut(body, metal, [-0.9, 0, 0], [-3.4, -0.6, 0], 0.07);
    for (let i = 0; i < 3; i++) mesh(body, new THREE.CylinderGeometry(0.22, 0.22, 0.6, 12), dark, -2.1 - i * 0.68, -0.33 - i * 0.16, 0).rotation.z = Math.PI / 2 + 0.24;
    strut(body, metal, [0, 0, -0.9], [0, -0.5, -10], 0.035);
    strut(body, metal, [0.4, -0.2, 0.6], [4.2, -2.4, 4.4], 0.02);
    strut(body, metal, [-0.4, -0.2, 0.6], [-4.2, -2.4, 4.4], 0.02);
    // still faintly signalling
    const beat = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("rgba(255,225,160,1)", "rgba(255,180,60,0)"), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    beat.position.set(0, 1.9, 0);
    group.add(beat);
    return {
        group,
        update(now, dt) {
            body.rotation.y += dt * 0.08;
            const k = Math.max(0, Math.sin(now / 700)) ** 8;
            beat.scale.setScalar(1.2 + k * 3.5);
            (beat.material as THREE.SpriteMaterial).opacity = 0.25 + k * 0.7;
        },
    };
}

// A station long left: modules in a line, a node at the middle, one pair of
// solar wings still whole and the other in tatters, a hole in its side, and a
// single lamp that won't quite go out
function derelict(): Built {
    const group = new THREE.Group();
    let s = 77;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const hull = std(0xc9c6bc, 0.8, 0.15, { emissive: 0x2b2d33, emissiveIntensity: 0.5 });
    const dirty = std(0x9a958a, 0.9, 0.1, { emissive: 0x24262b, emissiveIntensity: 0.5 });
    const metal = std(0x7b7f87, 0.5, 0.7);
    const cells = std(0x2a3f8a, 0.35, 0.4, { emissive: 0x0a1230, emissiveIntensity: 0.8, side: THREE.DoubleSide });
    const black = new THREE.MeshBasicMaterial({ color: 0x020203 });
    [
        [-9, 1.9, 4.6],
        [-4, 2.2, 4.6],
        [3.4, 2.2, 6],
        [9, 1.8, 4],
    ].forEach(([y, r, l], i) => {
        mesh(group, new THREE.CylinderGeometry(r, r, l, 28), i % 2 ? hull : dirty, 0, y, 0);
        [-1, 1].forEach((e) => mesh(group, new THREE.TorusGeometry(r * 1.01, 0.12, 8, 32), metal, 0, y + (e * l) / 2, 0).rotateX(Math.PI / 2));
        for (let k = 0; k < 5; k++) {
            const a = rand() * Math.PI * 2;
            const b = mesh(group, new THREE.BoxGeometry(0.5 + rand() * 0.6, 0.4 + rand() * 0.9, 0.3), metal, Math.cos(a) * r, y + (rand() - 0.5) * l * 0.7, Math.sin(a) * r);
            b.rotation.y = -a + Math.PI / 2;
        }
    });
    mesh(group, new THREE.SphereGeometry(2.5, 28, 18), hull, 0, -0.6, 0);
    // the hole, its edge torn outward
    const hole = mesh(group, new THREE.CircleGeometry(1.1, 24), black, 0, 3.6, 2.24);
    for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        const t = mesh(group, new THREE.ConeGeometry(0.2 + rand() * 0.16, 0.8 + rand() * 0.7, 4), dirty, Math.cos(a) * 1.15, 3.6 + Math.sin(a) * 1.15, 2.2);
        t.rotation.set(1.1, 0, a - Math.PI / 2);
    }
    hole.renderOrder = 1;
    // the wings
    const wing = (side: number, y: number, torn: boolean) => {
        const w = new THREE.Group();
        strut(w, metal, [side * 2, 0, 0], [side * 14, 0, 0], 0.1);
        for (let i = 0; i < 5; i++) {
            if (torn && rand() < 0.5) continue;
            for (const e of [-1, 1]) {
                if (torn && rand() < 0.45) continue;
                const p = mesh(w, new THREE.PlaneGeometry(2, 2.8), cells, side * (4 + i * 2.15), 0, e * 1.6);
                p.rotation.x = Math.PI / 2 + (torn ? (rand() - 0.5) * 1.3 : 0);
            }
        }
        w.position.y = y;
        w.rotation.z = torn ? side * -0.32 : 0;
        w.rotation.x = 0.5;
        group.add(w);
    };
    wing(1, -4, false);
    wing(-1, -4, false);
    wing(1, 9, true);
    wing(-1, 9, true);
    // what came off, drifting with it
    const bits = Array.from({ length: 16 }, () => {
        const a = rand() * Math.PI * 2;
        const m = mesh(group, new THREE.BoxGeometry(0.2 + rand() * 0.7, 0.08, 0.2 + rand() * 0.9), rand() < 0.4 ? cells : metal, Math.cos(a) * (5 + rand() * 8), (rand() - 0.3) * 22, Math.sin(a) * (5 + rand() * 8));
        m.rotation.set(rand() * 6, rand() * 6, 0);
        return m;
    });
    const lampMat = new THREE.SpriteMaterial({ map: glowTexture("rgba(255,120,90,1)", "rgba(255,40,20,0)"), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    const lamp = new THREE.Sprite(lampMat);
    lamp.position.set(0, 11.4, 0);
    group.add(lamp);
    return {
        group,
        update(now, dt) {
            bits.forEach((b, i) => (b.rotation.x += dt * (0.1 + (i % 5) * 0.06)));
            // (it stutters)
            const t = now / 1000;
            const on = Math.sin(t * 2.1) > 0.1 && Math.sin(t * 23) * Math.sin(t * 7.3) > -0.55;
            lamp.scale.setScalar(on ? 3.4 : 0.6);
            lampMat.opacity = on ? 0.95 : 0.3;
        },
    };
}

// The giant rock, a tunnel right through it, and the ice inside: walls of it,
// crystals growing in, and a cold light from somewhere
function cave(): Built {
    const group = new THREE.Group();
    const noise = perlin(83);
    const icy = perlin(29);
    // the rock: a closed ring of a profile (out along the tunnel's lip, over
    // the outside and back), roughened; never inside the tunnel
    const rock = new THREE.LatheGeometry(
        [
            [CAVE.inner + 0.6, -CAVE.half + 1],
            [CAVE.inner + 1.4, -CAVE.half - 0.6],
            [CAVE.inner + 4, -CAVE.half - 1.2],
            [CAVE.outer - 2.4, -CAVE.half + 2.4],
            [CAVE.outer, -CAVE.half * 0.6],
            [CAVE.outer + 0.8, -CAVE.half * 0.25],
            [CAVE.outer + 1, 0],
            [CAVE.outer + 0.6, CAVE.half * 0.3],
            [CAVE.outer, CAVE.half * 0.62],
            [CAVE.outer - 2.6, CAVE.half - 2.2],
            [CAVE.inner + 4, CAVE.half + 1.2],
            [CAVE.inner + 1.4, CAVE.half + 0.6],
            [CAVE.inner + 0.6, CAVE.half - 1],
        ]
            .flatMap(([r, y], i, all) => {
                // (more rings between the profile's points, for the lumps)
                const n = all[i + 1];
                return n ? Array.from({ length: 6 }, (_, k) => new THREE.Vector2(r + ((n[0] - r) * k) / 6, y + ((n[1] - y) * k) / 6)) : [new THREE.Vector2(r, y)];
            }),
        84,
    );
    rock.deleteAttribute("uv");
    const pos = rock.getAttribute("position") as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i);
        const r = Math.hypot(p.x, p.z);
        const lump = fbm(noise, p.x * 0.09 + 9, p.y * 0.09, p.z * 0.09, 4) * 7 + (0.5 - Math.abs(fbm(noise, p.x * 0.22, p.y * 0.22 + 5, p.z * 0.22, 3))) * 2 - 1;
        const out = THREE.MathUtils.smoothstep(r, CAVE.inner + 1, CAVE.outer - 3);
        const k = 1 + (lump * out) / Math.max(r, 1);
        pos.setXYZ(i, p.x * k, p.y + lump * 0.25 * out, p.z * k);
        const v = 0.3 + fbm(noise, p.x * 0.2 + 30, p.y * 0.2, p.z * 0.2, 3) * 0.22;
        // (frosted round the mouths)
        const frost = (1 - out) * 0.5;
        col.set([v * 0.95 + frost * 0.35, v * 0.88 + frost * 0.55, v * 0.8 + frost * 0.75], i * 3);
    }
    rock.setAttribute("color", new THREE.BufferAttribute(col, 3));
    // (made small and drawn big: the rock's grain is sized for a rock one unit across)
    const GRAIN = 5;
    rock.scale(1 / GRAIN, 1 / GRAIN, 1 / GRAIN);
    rock.computeVertexNormals();
    const rockMat = rockMaterial();
    rockMat.side = THREE.DoubleSide;
    mesh(group, rock, rockMat).scale.setScalar(GRAIN);
    // the ice
    const ice = new THREE.CylinderGeometry(CAVE.inner + 0.5, CAVE.inner + 0.5, CAVE.half * 2 - 1, 72, 40, true);
    const ip = ice.getAttribute("position") as THREE.BufferAttribute;
    const ic = new Float32Array(ip.count * 3);
    for (let i = 0; i < ip.count; i++) {
        p.fromBufferAttribute(ip, i);
        const h = fbm(icy, p.x * 0.28, p.y * 0.28, p.z * 0.28, 4);
        const k = 1 + Math.abs(h) * 0.16;
        ip.setXYZ(i, p.x * k, p.y, p.z * k);
        const d = 0.5 + h * 0.8;
        ic.set([0.05 + d * d * 0.3, 0.2 + d * d * 0.55, 0.42 + d * 0.5], i * 3);
    }
    ice.setAttribute("color", new THREE.BufferAttribute(ic, 3));
    ice.computeVertexNormals();
    const iceMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, emissive: 0x0a3a63, emissiveIntensity: 0.75, envMapIntensity: 0.7, side: THREE.BackSide });
    mesh(group, ice, iceMat);
    // the crystals, in from the walls
    const crystalMat = new THREE.MeshPhysicalMaterial({ color: 0xc4efff, roughness: 0.08, metalness: 0, clearcoat: 1, emissive: 0x2a9fe0, emissiveIntensity: 0.3, flatShading: true, transparent: true, opacity: 0.88 });
    const N = 150;
    const crystals = new THREE.InstancedMesh(new THREE.ConeGeometry(0.34, 1, 5), crystalMat, N);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const inward = new THREE.Vector3();
    let s = 41;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) {
        const cluster = Math.floor(i / 6);
        const a = cluster * 2.4 + (rand() - 0.5) * 0.35;
        const y = ((cluster + 0.5) / (N / 6) - 0.5) * (CAVE.half * 2 - 6) + (rand() - 0.5) * 2.4;
        const long = 1 + rand() * rand() * 2.6;
        const r = CAVE.inner + 0.7 - long * 0.42;
        inward.set(-Math.cos(a) + (rand() - 0.5) * 0.7, (rand() - 0.5) * 0.9, -Math.sin(a) + (rand() - 0.5) * 0.7).normalize();
        q.setFromUnitVectors(UP, inward);
        m4.compose(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), q, new THREE.Vector3(0.7 + rand() * 0.8, long, 0.7 + rand() * 0.8));
        crystals.setMatrixAt(i, m4);
    }
    crystals.frustumCulled = false;
    group.add(crystals);
    // a few loose boulders keeping it company
    const loose = rockGeometry(67);
    for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.4;
        mesh(group, loose, rockMat, Math.cos(a) * (CAVE.outer + 7 + (i % 3) * 3), (i - 3) * 6, Math.sin(a) * (CAVE.outer + 7 + (i % 3) * 3)).scale.setScalar(1 + (i % 4) * 0.5);
    }
    return {
        group,
        update(now) {
            iceMat.emissiveIntensity = 0.75 + Math.sin(now / 900) * 0.15;
        },
    };
}

export const buildPlace = (kind: PlaceKind): Built => (kind === "voyager" ? voyager() : kind === "derelict" ? derelict() : cave());

/** What each is, for the card when it's found. */
export const PLACE_SAYS: Record<PlaceKind, { name: string; say: string }> = {
    voyager: { name: "A lost Voyager", say: "The real Voyager 1 left in 1977 and is farther away than anything else people have made. Its golden record carries greetings in 55 languages." },
    derelict: { name: "A derelict station", say: "Nobody answers. Real ones get brought home: Mir was steered down into the Pacific in 2001, after 15 years up." },
    cave: { name: "The ice cave", say: "There really is ice out here: in 2010 astronomers found it all over the asteroid 24 Themis." },
};
