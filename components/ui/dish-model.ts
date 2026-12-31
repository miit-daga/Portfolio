import * as THREE from "three";

// A big tracking antenna, after the 34 m dishes that listen to spacecraft: a white
// bowl on a truss of beams, a small mirror held out in front of it on four legs, and
// the frame that turns it, on a ring of concrete. In metres; it stands at 0, looks
// along its own +z, and is only ever drawn at night under floodlights.

type P = [number, number, number];
type Beam = [P, P, number];
const [RIM, FOCAL] = [17, 12.4];
/** How far forward the bowl is, this far out from its middle. */
const bowl = (r: number) => (r * r) / (4 * FOCAL);
export const AXIS_UP = 20; // how high the axle is
export const MIRROR = 11.6; // the small mirror, in front of the bowl's middle
const FORWARD = 3.4; // the bowl's middle, in front of the axle

const round = (r: number, a: number, z: number): P => [Math.cos(a) * r, Math.sin(a) * r, z];

/** All the beams of one colour in one go. */
function beams(list: Beam[], mat: THREE.Material) {
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7), mat, list.length);
    const [a, b, at, up, q] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Quaternion()];
    list.forEach(([from, to, thick], i) => {
        a.set(...from);
        b.set(...to);
        at.copy(a).lerp(b, 0.5);
        const long = a.distanceTo(b);
        q.setFromUnitVectors(up, b.sub(a).normalize());
        mesh.setMatrixAt(i, new THREE.Matrix4().compose(at, q, new THREE.Vector3(thick, long, thick)));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
}
const box = (size: P, at: P, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    m.position.set(...at);
    m.castShadow = m.receiveShadow = true;
    return m;
};
const drum = (top: number, bottom: number, high: number, at: P, mat: THREE.Material, open = false) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, high, 56, 1, open), mat);
    m.position.set(...at);
    m.castShadow = m.receiveShadow = true;
    return m;
};

function picture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, colour = true) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d")!, size);
    const t = new THREE.CanvasTexture(c);
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
}
/** The bowl's face, seen straight on: rings of panels, solid near the middle and full of small holes further out. */
const panels = () =>
    picture(1024, (g, s) => {
        const m = s / 2;
        const px = (r: number) => (r / RIM) * m;
        g.fillStyle = "#e9eae7";
        g.fillRect(0, 0, s, s);
        g.fillStyle = "#b9bfc1";
        g.beginPath();
        g.arc(m, m, m, 0, Math.PI * 2);
        g.arc(m, m, px(11.6), 0, Math.PI * 2, true);
        g.fill();
        g.strokeStyle = "rgba(52,62,70,0.72)";
        const rings: [number, number][] = [[3, 12], [5.8, 24], [8.7, 24], [11.6, 48], [14.4, 48], [17, 48]];
        rings.forEach(([r, n], i) => {
            g.lineWidth = i === 3 ? 2.4 : 1.3;
            g.beginPath();
            g.arc(m, m, px(r) - 1, 0, Math.PI * 2);
            g.stroke();
            const inner = i ? rings[i - 1][0] : 1.5;
            for (let k = 0; k < n; k++) {
                const a = (k / n) * Math.PI * 2;
                g.lineWidth = 1;
                g.beginPath();
                g.moveTo(m + Math.cos(a) * px(inner), m + Math.sin(a) * px(inner));
                g.lineTo(m + Math.cos(a) * px(r), m + Math.sin(a) * px(r));
                g.stroke();
            }
        });
        g.fillStyle = "#30383d";
        g.beginPath();
        g.arc(m, m, px(1.45), 0, Math.PI * 2);
        g.fill();
    });

function face(front: THREE.Material, back: THREE.Material) {
    const line = Array.from({ length: 27 }, (_, i) => new THREE.Vector2(Math.max(0.001, (i / 26) * RIM), bowl((i / 26) * RIM)));
    const shape = new THREE.LatheGeometry(line, 96);
    // (the picture laid on it from straight in front)
    const [at, uv] = [shape.getAttribute("position"), shape.getAttribute("uv")];
    for (let i = 0; i < at.count; i++) uv.setXY(i, 0.5 + at.getX(i) / RIM / 2, 0.5 + at.getZ(i) / RIM / 2);
    const all = new THREE.Group();
    for (const [mat, lift] of [[front, 0], [back, -0.14]] as const) {
        const m = new THREE.Mesh(shape, mat);
        m.position.z = lift;
        m.rotation.x = Math.PI / 2;
        m.castShadow = m.receiveShadow = true;
        all.add(m);
    }
    return all;
}

/** The truss behind the bowl: 24 ribs, deep near the middle, tied by rings. */
function trussBehind(): Beam[] {
    const n = 24;
    const out: Beam[] = [];
    const stops = [4.2, 7.6, 11, 14.2, 16.8];
    const depth = [5.4, 4.6, 3.5, 2.2, 0.7];
    for (let k = 0; k < n; k++) {
        const [a, next] = [(k / n) * Math.PI * 2, ((k + 1) / n) * Math.PI * 2];
        stops.forEach((r, i) => {
            const [near, far] = [bowl(r) - 0.2, bowl(r) - depth[i]];
            out.push([round(r, a, near), round(r, a, far), 0.09], [round(r, a, far), round(r, next, far), 0.085]);
            if (i === stops.length - 1) return void out.push([round(r, a, near), round(r, next, near), 0.12]);
            const on = stops[i + 1];
            out.push([round(r, a, far), round(on, a, bowl(on) - depth[i + 1]), 0.12], [round(r, a, far), round(on, a, bowl(on) - 0.2), 0.075]);
            if (i % 2 === 0) out.push([round(r, a, far), round(on, next, bowl(on) - depth[i + 1]), 0.06]);
        });
    }
    return out;
}
/** The four legs out to the small mirror, each a pair of rods laced together. */
function legs(): Beam[] {
    const out: Beam[] = [];
    for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        const [foot, head] = [round(9.6, a, bowl(9.6)), round(1.5, a, MIRROR + 0.6)];
        const [foot2, head2] = [round(10.8, a, bowl(10.8)), round(1.9, a, MIRROR + 1.5)];
        out.push([foot, head, 0.13], [foot2, head2, 0.13]);
        const at = (p: P, q: P, f: number): P => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
        for (let i = 0; i < 9; i++) out.push([at(foot, head, i / 9), at(foot2, head2, (i + 0.5) / 9), 0.05], [at(foot2, head2, (i + 0.5) / 9), at(foot, head, (i + 1) / 9), 0.05]);
    }
    return out;
}
/** What it stands on and turns with: two braced frames up to the axle, a floor between them, and rails. */
function frame(): Beam[] {
    const out: Beam[] = [];
    for (const s of [-1, 1]) {
        const top: P = [s * 6.4, AXIS_UP - 0.6, 0];
        const [front, rear]: P[] = [[s * 9.4, 2, 8.4], [s * 9.4, 2, -8.4]];
        const [midF, midR]: P[] = [[s * 7.9, 11, 4.2], [s * 7.9, 11, -4.2]];
        out.push([front, top, 0.42], [rear, top, 0.42], [front, rear, 0.42], [midF, midR, 0.3], [front, midR, 0.2], [rear, midF, 0.2], [[s * 9.4, 2, 0], midF, 0.24], [[s * 9.4, 2, 0], midR, 0.24]);
    }
    for (const z of [-1, 1]) out.push([[-9.4, 2, z * 8.4], [9.4, 2, z * 8.4], 0.42], [[-7.9, 11, z * 4.2], [7.9, 11, z * 4.2], 0.3], [[-9.4, 2, z * 8.4], [7.9, 11, z * 4.2], 0.2], [[9.4, 2, z * 8.4], [-7.9, 11, z * 4.2], 0.2]);
    out.push([[-6.4, AXIS_UP - 0.6, 0], [6.4, AXIS_UP - 0.6, 0], 0.55]);
    const rail = (y: number, w: number, d: number) => {
        for (const h of [0.55, 1.1]) out.push([[-w, y + h, d], [w, y + h, d], 0.04], [[-w, y + h, -d], [w, y + h, -d], 0.04], [[-w, y + h, -d], [-w, y + h, d], 0.04], [[w, y + h, -d], [w, y + h, d], 0.04]);
        for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) out.push([[-w + (i / 8) * 2 * w, y, s * d], [-w + (i / 8) * 2 * w, y + 1.1, s * d], 0.04]);
    };
    rail(11.2, 8.6, 5.2);
    rail(2.4, 10.4, 9.4);
    return out;
}

export function buildDish() {
    const paint = new THREE.MeshStandardMaterial({ color: 0xe9ebe8, roughness: 0.62, metalness: 0.05 });
    const grey = new THREE.MeshStandardMaterial({ color: 0xa9b1b4, roughness: 0.7, metalness: 0.1 });
    const front = new THREE.MeshStandardMaterial({ map: panels(), roughness: 0.6, side: THREE.BackSide });
    const back = new THREE.MeshStandardMaterial({ color: 0xc9cecf, roughness: 0.8, side: THREE.FrontSide });
    const concrete = new THREE.MeshStandardMaterial({ color: 0x8d8c86, roughness: 0.95 });
    const lit = new THREE.MeshBasicMaterial({ color: 0xffd79a });

    const all = new THREE.Group();
    all.add(drum(12.6, 13.2, 1.5, [0, 0.75, 0], concrete), drum(11.6, 11.6, 0.3, [0, 1.65, 0], grey));
    // what turns round
    const turns = new THREE.Group();
    turns.add(beams(frame(), paint), box([20.8, 0.3, 18.8], [0, 2.2, 0], grey), box([17.2, 0.25, 10.4], [0, 11.1, 0], grey), drum(2.1, 2.1, 10, [0, 6.4, 0], paint), box([5.4, 3.4, 4.6], [-4.6, 4.1, -5.2], paint), box([4.2, 3, 3.8], [5, 12.8, -1.6], paint));
    for (const [x, y, z] of [[-6.2, 4.4, -2.87], [-4.6, 4.4, -2.87], [-3, 4.4, -2.87], [4.1, 13.1, 0.33], [5.8, 13.1, 0.33]]) turns.add(box([0.95, 0.95, 0.05], [x, y, z], lit));
    all.add(turns);
    // and what tips up
    const tips = new THREE.Group();
    tips.position.y = AXIS_UP;
    const hub = drum(3.1, 4.3, 3.6, [0, 0, 1.1], paint);
    hub.rotation.x = Math.PI / 2;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.32, 8, 48, Math.PI * 0.95), paint);
    wheel.rotation.set(0, Math.PI / 2, -Math.PI * 0.475 + Math.PI);
    wheel.castShadow = true;
    const arms: Beam[] = [-1, 1].flatMap((s): Beam[] => [[[s * 3.4, 0, 0.4], [s * 2.4, 0, -7.4], 0.36], [[0, s * 3, 0.6], [0, s * 5.2, -5.3], 0.22], [[0, s * 5.2, -5.3], [0, 0, -7.4], 0.2]]);
    tips.add(hub, wheel, beams(arms, paint), box([6.4, 2.5, 2.3], [0, 0, -7.6], grey));
    const dish = new THREE.Group();
    dish.position.z = FORWARD;
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(3.2, 40, 12, 0, Math.PI * 2, 0, 0.62), paint);
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.z = MIRROR + 3.4;
    const horn = drum(0.7, 1.35, 2.4, [0, 0, 1.2], paint);
    horn.rotation.x = Math.PI / 2;
    const cabin = drum(1.5, 1.5, 1.1, [0, 0, MIRROR + 1.2], grey);
    cabin.rotation.x = Math.PI / 2;
    dish.add(face(front, back), beams(trussBehind(), paint), beams(legs(), paint), mirror, horn, cabin);
    tips.add(dish);
    turns.add(tips);
    return {
        group: all,
        /** Turns it to look `az` degrees round from north by east, `el` up. (North is -z, east +x.) */
        point(az: number, el: number) {
            turns.rotation.y = Math.PI - (az * Math.PI) / 180;
            tips.rotation.x = (-el * Math.PI) / 180;
        },
        /** Where the signal comes together: just inside the small mirror. */
        focus: (out = new THREE.Vector3()) => dish.localToWorld(out.set(0, 0, MIRROR)),
        middle: (out = new THREE.Vector3()) => dish.localToWorld(out.set(0, 0, 0)),
        dispose: () => front.map?.dispose(),
    };
}

/** The ground round it, going off into the dark; its compass, lamps and two low buildings. */
export function buildYard() {
    const all = new THREE.Group();
    const soil = picture(1024, (g, s) => {
        g.fillStyle = "#6f675a";
        g.fillRect(0, 0, s, s);
        for (let i = 0; i < 26000; i++) {
            const v = Math.random();
            g.fillStyle = v < 0.5 ? `rgba(40,36,30,${0.1 + v * 0.3})` : `rgba(176,166,146,${(v - 0.5) * 0.4})`;
            const r = 0.6 + Math.random() * 1.9;
            g.fillRect(Math.random() * s, Math.random() * s, r, r);
        }
        // the paved round, and the road up to it
        g.fillStyle = "#7d7b75";
        g.beginPath();
        g.arc(s / 2, s / 2, s * 0.205, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#4b4a48";
        g.fillRect(s * 0.475, s * 0.68, s * 0.05, s * 0.32);
        g.strokeStyle = "rgba(235,235,225,0.75)";
        g.lineWidth = 1.6;
        g.setLineDash([12, 12]);
        g.beginPath();
        g.moveTo(s * 0.5, s * 0.72);
        g.lineTo(s * 0.5, s);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = "rgba(240,240,232,0.9)";
        g.font = "700 30px system-ui, sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        for (const [t, x, y] of [["N", 0, -1], ["E", 1, 0], ["S", 0, 1], ["W", -1, 0]] as const) g.fillText(t, s / 2 + x * s * 0.178, s / 2 + y * s * 0.178);
    });
    const fade = picture(256, (g, s) => {
        const away = g.createRadialGradient(s / 2, s / 2, s * 0.17, s / 2, s / 2, s * 0.5);
        away.addColorStop(0, "#fff");
        away.addColorStop(0.55, "#777");
        away.addColorStop(1, "#000");
        g.fillStyle = away;
        g.fillRect(0, 0, s, s);
    }, false);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshStandardMaterial({ map: soil, alphaMap: fade, transparent: true, roughness: 1, depthWrite: false }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    all.add(ground);

    const wall = new THREE.MeshStandardMaterial({ color: 0xb9b6ab, roughness: 0.9 });
    const lit = new THREE.MeshBasicMaterial({ color: 0xffcf8a });
    for (const [x, z, w, turn] of [[-31, -13, 15, 0.45], [33, -17, 11, -0.5]]) {
        const hut = new THREE.Group();
        hut.add(box([w, 4.2, 7], [0, 2.1, 0], wall), box([w + 0.7, 0.35, 7.7], [0, 4.3, 0], wall));
        for (let i = 0; i < Math.floor(w / 2.6); i++) if (i !== 2) hut.add(box([1.3, 1.1, 0.06], [-w / 2 + 1.7 + i * 2.6, 2.5, 3.52], lit));
        hut.position.set(x, 0, z);
        hut.rotation.y = turn;
        all.add(hut);
    }
    const lamps = [[-22, 9], [23, 7], [-20, -20], [21, -21]].map(([x, z]) => new THREE.Vector3(x, 8.4, z));
    const posts: Beam[] = lamps.map((l) => [[l.x, 0, l.z], [l.x, l.y, l.z], 0.13]);
    for (let i = 0; i < 40; i++) {
        const [a, b] = [(i / 40) * Math.PI * 2, ((i + 1) / 40) * Math.PI * 2];
        // (open where the road comes in, to the south)
        if (Math.abs(a - Math.PI / 2) < 0.13 || Math.abs(b - Math.PI / 2) < 0.13) continue;
        const [p, q]: P[] = [[Math.cos(a) * 27, 0, Math.sin(a) * 27], [Math.cos(b) * 27, 0, Math.sin(b) * 27]];
        posts.push([p, [p[0], 1.9, p[2]], 0.05]);
        for (const y of [0.7, 1.3, 1.85]) posts.push([[p[0], y, p[2]], [q[0], y, q[2]], 0.018]);
    }
    all.add(beams(posts, new THREE.MeshStandardMaterial({ color: 0x9aa1a3, roughness: 0.6, metalness: 0.4 })));
    return {
        group: all,
        lamps,
        dispose() {
            soil.dispose();
            fade.dispose();
        },
    };
}
