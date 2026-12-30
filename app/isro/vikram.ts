import * as THREE from "three";
import { glowTexture, normalMap, perlin } from "@/app/arcade/space";

// Vikram, Chandrayaan-3's lander, after ISRO's drawings and its photographs before
// launch: 2 m square and 1.17 m tall, narrower at the top, wrapped in gold foil,
// solar panels on three sides and the rover's ramp folded up on the fourth, four
// engines underneath and four legs. Metres; its feet stand at 0.

type V3 = [number, number, number];
const BOTTOM = 0.92;
const TOP = BOTTOM + 1.166;
const [WIDE, NARROW] = [1, 0.72]; // half its width, at the bottom and at the top
const LEAN = Math.atan2(WIDE - NARROW, TOP - BOTTOM);
const QUARTER = Math.PI / 2;

const v = (p: V3) => new THREE.Vector3(...p);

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

function drawn(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
    const c = document.createElement("canvas");
    [c.width, c.height] = [w, h];
    draw(c.getContext("2d")!);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
}
/** Solar cells: rows of near-black tiles with thin bright lines between. */
const cells = () =>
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

function materials() {
    const folds = crinkles();
    const metal = (color: number, roughness: number, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, ...more });
    return {
        foil: metal(0xf0bb4c, 0.42, { normalMap: folds, normalScale: new THREE.Vector2(0.75, 0.75) }),
        copper: metal(0xc08e5c, 0.48),
        silver: metal(0xc9ccd2, 0.4),
        dark: metal(0x55565c, 0.5, { side: THREE.DoubleSide }),
        white: new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.65 }),
        black: new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.6 }),
        cells: new THREE.MeshStandardMaterial({ map: cells(), roughness: 0.28, metalness: 0.35 }),
        ramp: new THREE.MeshStandardMaterial({ map: ramp(), roughness: 0.6 }),
        flag: new THREE.MeshStandardMaterial({ map: flag(), roughness: 0.7 }),
    };
}
type Kit = ReturnType<typeof materials>;

/** Its body: eight-sided, four wide faces and four narrow corners, closing in toward the top. */
function body() {
    const ring = (half: number, cut: number, y: number): V3[] => {
        const c = half - cut;
        return [[half, y, -c], [half, y, c], [c, y, half], [-c, y, half], [-half, y, c], [-half, y, -c], [-c, y, -half], [c, y, -half]];
    };
    const low = ring(WIDE, 0.3, BOTTOM);
    const high = ring(NARROW, 0.24, TOP);
    const at: number[] = [];
    const uv: number[] = [];
    // (the foil's folds lie flat on each face: measured along it and up it)
    const face = (...corners: V3[]) => {
        const [a, b, c] = corners.map(v);
        const out = new THREE.Vector3().crossVectors(b.clone().sub(a), c.sub(a)).normalize();
        const across = Math.abs(out.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(out).normalize();
        const upward = out.clone().cross(across);
        for (const p of corners) {
            at.push(...p);
            uv.push(v(p).dot(across) * 0.8, v(p).dot(upward) * 0.8);
        }
    };
    for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        face(low[i], high[j], low[j]);
        face(low[i], high[i], high[j]);
        face([0, TOP, 0], high[j], high[i]);
        face([0, BOTTOM, 0], low[i], low[j]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return geo;
}

function rod(a: V3, b: V3, thick: number, mat: THREE.Material) {
    const [from, to] = [v(a), v(b)];
    const m = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, from.distanceTo(to), 12), mat);
    m.position.copy(from).lerp(to, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    return m;
}
function box(size: V3, at: V3, mat: THREE.Material) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    m.position.set(...at);
    return m;
}

/** Something laid flat on one of its four leaning sides: `out` from the face, `up` it from the middle. */
function onSide(what: THREE.Object3D, side: number, { out = 0.03, up = 0, across = 0 }) {
    const turn = new THREE.Group();
    const lean = new THREE.Group();
    lean.position.set(0, (BOTTOM + TOP) / 2, (WIDE + NARROW) / 2);
    lean.rotation.x = -LEAN;
    what.position.set(across, up, out);
    lean.add(what);
    turn.add(lean);
    turn.rotation.y = side * QUARTER;
    return turn;
}

function sides(kit: Kit) {
    const all = new THREE.Group();
    const edge = kit.dark;
    for (const side of [0, 2, 3]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.16, 0.03), [edge, edge, edge, edge, kit.cells, kit.foil]);
        all.add(onSide(panel, side, { out: 0.075, up: side === 3 ? 0.05 : 0 }));
    }
    // the fourth: the ramp between its rails, the instrument box on it, and the flag
    const folded = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.04), [edge, edge, edge, edge, kit.ramp, edge]);
    all.add(onSide(folded, 1, { out: 0.05 }));
    for (const x of [-0.33, 0.33]) all.add(onSide(box([0.045, 1.16, 0.07], [0, 0, 0], kit.silver), 1, { out: 0.06, across: x }));
    all.add(onSide(box([0.2, 0.22, 0.12], [0, 0, 0], kit.foil), 1, { out: 0.12, up: 0.12 }));
    all.add(onSide(new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.18), kit.flag), 1, { out: 0.02, up: 0.12, across: -0.52 }));
    all.add(onSide(box([0.1, 0.1, 0.16], [0, 0, 0], kit.black), 1, { out: 0.08, up: -0.3, across: 0.5 }));
    all.add(onSide(box([0.12, 0.09, 0.14], [0, 0, 0], kit.silver), 1, { out: 0.07, up: 0.28, across: 0.48 }));
    return all;
}

function deck(kit: Kit) {
    const all = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.4, 40, 20, 0, Math.PI * 2, 0, QUARTER), kit.foil);
    const wraps = dome.geometry.getAttribute("uv");
    for (let i = 0; i < wraps.count; i++) wraps.setXY(i, wraps.getX(i) * 2, wraps.getY(i) * 0.9);
    dome.position.y = TOP + 0.1;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.12, 40), kit.foil);
    skirt.position.y = TOP + 0.05;
    all.add(dome, skirt);
    for (const a of [0.4, 0.4 + QUARTER]) {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 8, 40, Math.PI), kit.silver);
        strap.position.y = TOP + 0.1;
        strap.rotation.y = a;
        all.add(strap);
    }
    // the reflectors on their tripod, two aerials, and the sensors at a corner
    const plate: V3 = [0.38, TOP + 0.62, 0.3];
    all.add(box([0.3, 0.02, 0.16], plate, kit.white));
    for (const foot of [[0.62, TOP, 0.1], [0.3, TOP, 0.62], [0.6, TOP, 0.52]] as V3[]) all.add(rod(foot, plate, 0.013, kit.silver));
    for (const x of [-0.1, 0, 0.1]) all.add(rod([plate[0] + x, plate[1], plate[2]], [plate[0] + x, plate[1] + 0.12, plate[2]], 0.012, kit.silver));
    all.add(rod([-0.5, TOP, 0.45], [-0.62, TOP + 0.42, 0.55], 0.035, kit.black));
    all.add(box([0.26, 0.2, 0.22], [-0.68, TOP + 0.02, 0.62], kit.foil), box([0.2, 0.16, 0.2], [-0.62, TOP + 0.08, -0.5], kit.silver));
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 24), kit.copper);
    dish.position.set(0.52, TOP + 0.1, -0.42);
    dish.rotation.set(0.9, 0, -0.5);
    all.add(dish);
    return all;
}

/** One leg, out from a corner of the body to its foot. */
function leg(kit: Kit, corner: number) {
    const all = new THREE.Group();
    const [hip, knee, foot]: V3[] = [[1.14, BOTTOM + 0.12, 0], [1.6, 0.47, 0], [1.98, 0.09, 0]];
    all.add(rod(hip, knee, 0.05, kit.white), rod(knee, foot, 0.03, kit.copper), rod([1.53, 0.54, 0], [1.67, 0.4, 0], 0.062, kit.dark));
    for (const s of [-1, 1]) all.add(rod([0.86, BOTTOM - 0.02, s * 0.52], [1.58, 0.48, s * 0.03], 0.026, kit.foil));
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.12, 28), kit.copper);
    pad.position.set(1.98, 0.06, 0);
    all.add(pad);
    all.rotation.y = (corner + 0.5) * QUARTER;
    return all;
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

/** An engine: its bell, and what little of its flame shows with no air round it. */
function engine(kit: Kit, dot: THREE.Texture, side: number) {
    const all = new THREE.Group();
    const profile = [[0.05, 0], [0.055, -0.05], [0.09, -0.16], [0.13, -0.28], [0.155, -0.4]].map(([x, y]) => new THREE.Vector2(x, y));
    all.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 32), kit.dark));
    const uniforms = { uPower: { value: 0 } };
    const flame = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.62, 2.6, 32, 12, true), new THREE.ShaderMaterial({ ...flameShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    flame.position.y = -1.68;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffb27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.y = -0.38;
    glow.scale.setScalar(0.6);
    all.add(flame, glow);
    const a = side * QUARTER;
    all.position.set(Math.sin(a) * 0.62, BOTTOM + 0.02, Math.cos(a) * 0.62);
    return {
        all,
        burn(power: number) {
            uniforms.uPower.value = power;
            flame.visible = glow.visible = power > 0.001;
            glow.material.opacity = power * 0.8;
        },
    };
}

export function buildVikram() {
    const kit = materials();
    const dot = glowTexture();
    const group = new THREE.Group();
    const under = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.5, 0.16, 40), kit.white);
    under.position.y = BOTTOM - 0.07;
    group.add(new THREE.Mesh(body(), kit.foil), under, sides(kit), deck(kit));
    for (let i = 0; i < 4; i++) group.add(leg(kit, i));
    group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    const engines = [0, 1, 2, 3].map((side) => engine(kit, dot, side));
    engines.forEach((e) => {
        e.all.children[0].castShadow = true;
        group.add(e.all);
    });
    return {
        group,
        /** Its four engines: two that go off at the first hover, and the two that take it down. */
        burn(first: number, second: number) {
            engines.forEach((e, i) => e.burn(i % 2 ? first : second));
        },
        dispose() {
            dot.dispose();
            for (const m of Object.values(kit)) {
                m.map?.dispose();
                m.normalMap?.dispose();
            }
        },
    };
}
