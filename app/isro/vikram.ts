import * as THREE from "three";
import { box, engine, rod, shaded, v, type Kit, type V3 } from "./craft-parts";

// Vikram, Chandrayaan-3's lander, after ISRO's drawings and its photographs before
// launch: 2 m square and 1.17 m tall, narrower at the top, wrapped in gold foil,
// solar panels on three sides and the rover's ramp folded up on the fourth, four
// engines underneath and four legs. Metres; its feet stand at 0.

export const BOTTOM = 0.92;
const TOP = BOTTOM + 1.166;
const [WIDE, NARROW] = [1, 0.72]; // half its width, at the bottom and at the top
const LEAN = Math.atan2(WIDE - NARROW, TOP - BOTTOM);
const QUARTER = Math.PI / 2;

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

/** Vikram, made of `kit`; `dot` is the glow in its engines. */
export function buildVikram(kit: Kit, dot: THREE.Texture) {
    const group = new THREE.Group();
    const under = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.5, 0.16, 40), kit.white);
    under.position.y = BOTTOM - 0.07;
    group.add(new THREE.Mesh(body(), kit.foil), under, sides(kit), deck(kit));
    for (let i = 0; i < 4; i++) group.add(leg(kit, i));
    shaded(group);
    const engines = [0, 1, 2, 3].map((side) => engine(kit, dot, [Math.sin(side * QUARTER) * 0.62, BOTTOM + 0.02, Math.cos(side * QUARTER) * 0.62]));
    engines.forEach((e) => group.add(e.all));
    return {
        group,
        /** Its four engines: two that go off at the first hover, and the two that take it down. */
        burn(first: number, second: number) {
            engines.forEach((e, i) => e.burn(i % 2 ? first : second));
        },
    };
}
