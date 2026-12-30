import * as THREE from "three";
import type { Category, Satellite } from "@/lib/isro/satellites";
import { box, rod, shaded, type Kit, type V3 } from "./craft-parts";

// A satellite of each kind, for the close view on ./satellites-globe.tsx: what one of
// its sort looks like, not a portrait of each. In metres: the Earth is down (-y), the
// solar wings reach out along x and turn about it to face the Sun.

export type Model = { group: THREE.Group; wings: THREE.Group; /** how far off to see it whole */ off: number; kind: string };

function wing(kit: Kit, wings: THREE.Group, side: number, { from, panels, w, h }: { from: number; panels: number; w: number; h: number }) {
    wings.add(rod([side * (from - 0.75), 0, 0], [side * from, 0, 0], 0.012 + h * 0.018, kit.silver));
    for (let i = 0; i < panels; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), [kit.dark, kit.dark, kit.dark, kit.dark, kit.cells, kit.silver]);
        m.position.x = side * (from + w / 2 + i * (w + 0.07));
        wings.add(m);
    }
}
/** A dish, its open side to the Earth and a little outward. */
function dish(kit: Kit, size: number, at: V3, lean: V3) {
    const deep = new THREE.Mesh(new THREE.SphereGeometry(size * 1.25, 40, 14, 0, Math.PI * 2, 0, 0.42), kit.shell);
    deep.position.y = -size * 1.25;
    const all = new THREE.Group().add(deep);
    all.position.set(...at);
    all.rotation.set(...lean);
    return all;
}
const drum = (kit: THREE.Material, top: number, bottom: number, high: number, at: V3) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, high, 40), kit);
    m.position.set(...at);
    return m;
};

type Build = (kit: Kit, group: THREE.Group, wings: THREE.Group) => { off: number; kind: string };

/** A big box with two long wings and a dish unfolded to either side. */
const relay: Build = (kit, group, wings) => {
    group.add(box([2, 2.7, 1.9], [0, 0, 0], kit.foil), box([1.6, 0.12, 1.5], [0, -1.42, 0], kit.white), drum(kit.silver, 0.24, 0.3, 0.3, [0, 1.5, 0]));
    for (const s of [-1, 1]) {
        group.add(dish(kit, 1.1, [0, -0.5, s * 2.05], [s * -0.35, 0, 0]), rod([0, -1.1, s * 0.9], [0, -0.7, s * 1.7], 0.04, kit.silver), box([0.3, 0.45, 0.3], [0.4, -1.65, s * 0.4], kit.silver));
        wing(kit, wings, s, { from: 1.9, panels: 4, w: 2.1, h: 2.3 });
    }
    return { off: 36, kind: "communication satellite" };
};
/** NavIC's: a smaller box, its face to the Earth a plate of aerials. */
const navigator_: Build = (kit, group, wings) => {
    group.add(box([1.6, 1.5, 1.5], [0, 0, 0], kit.foil), drum(kit.white, 0.72, 0.72, 0.1, [0, -0.82, 0]), drum(kit.silver, 0.2, 0.26, 0.26, [0, 0.88, 0]));
    for (let i = 0; i < 12; i++) {
        const [a, r] = [(i / 12) * Math.PI * 2, i % 2 ? 0.55 : 0.28];
        group.add(drum(kit.copper, 0.09, 0.09, 0.3, [Math.cos(a) * r, -1, Math.sin(a) * r]));
    }
    group.add(dish(kit, 0.42, [0.5, -0.8, 0.95], [-0.2, 0, 0]));
    for (const s of [-1, 1]) wing(kit, wings, s, { from: 1.55, panels: 2, w: 1.5, h: 1.6 });
    return { off: 18, kind: "navigation satellite" };
};
/** INSAT's: one wing only, so the instruments' other side stays cold, and a sail to balance it. */
const watcher: Build = (kit, group, wings) => {
    group.add(box([1.7, 1.7, 1.6], [0, 0, 0], kit.foil), box([0.6, 0.7, 0.6], [-0.35, -1.1, 0.3], kit.black), drum(kit.silver, 0.24, 0.24, 0.6, [0.4, -1.1, 0.3]), drum(kit.white, 0.4, 0.55, 0.12, [0.1, -0.92, -0.4]));
    group.add(rod([-0.85, 0.3, 0], [-6.2, 0.6, 0], 0.03, kit.silver), drum(kit.silver, 0.1, 0.55, 1.1, [-6.4, 0.62, 0]));
    group.add(dish(kit, 0.5, [0, -0.5, 1.15], [-0.4, 0, 0]));
    wing(kit, wings, 1, { from: 1.6, panels: 3, w: 1.6, h: 1.7 });
    return { off: 24, kind: "weather satellite" };
};
/** An Earth observer: a telescope looking down through a box, between two wings. */
const observer: Build = (kit, group, wings) => {
    group.add(drum(kit.foil, 0.75, 0.85, 1.7, [0, 0.1, 0]), drum(kit.black, 0.5, 0.52, 0.8, [0, -1.1, 0]), drum(kit.silver, 0.54, 0.54, 0.08, [0, -1.48, 0]), box([0.5, 0.4, 0.4], [0.35, 1.1, 0.2], kit.silver), box([0.35, 0.3, 0.3], [-0.35, 1.05, -0.2], kit.foil));
    group.add(dish(kit, 0.28, [0.75, -0.95, 0.5], [0, 0, 0]));
    for (const s of [-1, 1]) wing(kit, wings, s, { from: 1.35, panels: 2, w: 1.15, h: 1.5 });
    return { off: 13.5, kind: "Earth-observation satellite" };
};
/** A telescope that looks the other way. */
const observatory: Build = (kit, group, wings) => {
    group.add(box([1.3, 1.1, 1.3], [0, -0.3, 0], kit.foil));
    for (const [x, z, r] of [[-0.32, 0.3, 0.26], [0.32, 0.3, 0.26], [0, -0.32, 0.3]]) group.add(drum(kit.white, r, r, 1.5, [x, 0.95, z]), drum(kit.black, r * 0.86, r * 0.86, 0.04, [x, 1.71, z]));
    for (const s of [-1, 1]) wing(kit, wings, s, { from: 1.45, panels: 2, w: 1.2, h: 1.4 });
    return { off: 14, kind: "space observatory" };
};
/** A small one: a cube, its cells on its own sides and two short wings. */
const small: Build = (kit, group, wings) => {
    group.add(box([0.62, 0.74, 0.62], [0, 0, 0], kit.foil), drum(kit.black, 0.17, 0.18, 0.2, [0, -0.46, 0]), rod([0.24, 0.37, 0.24], [0.24, 0.85, 0.3], 0.012, kit.silver), rod([-0.24, 0.37, -0.2], [-0.3, 0.8, -0.3], 0.012, kit.silver));
    for (const s of [-1, 1]) {
        const cells = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.62), kit.cells);
        cells.position.z = s * 0.314;
        if (s < 0) cells.rotation.y = Math.PI;
        group.add(cells);
        wing(kit, wings, s, { from: 1.05, panels: 1, w: 0.75, h: 0.7 });
    }
    return { off: 6.6, kind: "small satellite" };
};
/** POEM: the last stage of a PSLV, still up there, with experiments round its top. */
const stage: Build = (kit, group) => {
    group.add(drum(kit.foil, 1.3, 1.4, 1.9, [0, 0, 0]), drum(kit.silver, 0.9, 1.3, 0.5, [0, 1.2, 0]), drum(kit.white, 0.9, 0.9, 0.1, [0, 1.5, 0]));
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const cells = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.3), kit.cells);
        cells.position.set(Math.sin(a) * 1.42, 0.1, Math.cos(a) * 1.42);
        cells.rotation.y = a;
        group.add(cells);
    }
    for (const s of [-1, 1]) group.add(drum(kit.dark, 0.16, 0.42, 0.9, [s * 0.55, -1.4, 0]), box([0.3, 0.35, 0.3], [s * 0.4, 1.7, 0.2], kit.black));
    return { off: 12, kind: "rocket stage turned laboratory" };
};

const BUILDS: Record<Category, Build> = { navigation: navigator_, communication: relay, weather: watcher, earth: observer, science: observatory, tech: small, student: small, private: small, other: small };
const buildFor = (s: Satellite) => (s.name.startsWith("POEM") ? stage : BUILDS[s.category]);

/** The model for a satellite; the same one for all of its kind. */
export function modelMaker(kit: Kit) {
    const made = new Map<Build, Model>();
    return (s: Satellite): Model => {
        const build = buildFor(s);
        const had = made.get(build);
        if (had) return had;
        const [group, wings] = [new THREE.Group(), new THREE.Group()];
        const about = build(kit, group, wings);
        group.add(wings);
        shaded(group);
        const model = { group, wings, ...about };
        made.set(build, model);
        return model;
    };
}
