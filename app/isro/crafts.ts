import * as THREE from "three";
import { box, drawn, engine, flame, rod, shaded, type Kit, type V3 } from "./craft-parts";
import { BOTTOM, buildVikram } from "./vikram";

// The rest of the ISRO page's spacecraft, after ISRO's drawings and photographs, at
// their real sizes in metres: Chandrayaan-3 whole (Vikram on its propulsion module),
// the top of the LVM3 that carried it, Mangalyaan and Aditya-L1. Each is centred on
// itself, its engine firing down (-y).

export type Craft = { group: THREE.Group; burn: (power: number) => void };
const QUARTER = Math.PI / 2;

/** A solar panel: cells on the side that faces +z, foil behind. */
function panel(kit: Kit, w: number, h: number, at: V3) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), [kit.dark, kit.dark, kit.dark, kit.dark, kit.cells, kit.silver]);
    m.position.set(...at);
    return m;
}
function drum(top: number, bottom: number, high: number, at: V3, mat: THREE.Material) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, high, 48), mat);
    m.position.set(...at);
    return m;
}

/** Chandrayaan-3 as it flew to the Moon: the box of the propulsion module, the cone that holds the lander, and Vikram. */
export function buildModule(kit: Kit, dot: THREE.Texture) {
    const MIDDLE = 2.3;
    const carrier = new THREE.Group();
    carrier.add(
        box([1.55, 1.2, 1.4], [0, 0.95, 0], kit.foil),
        box([0.62, 0.7, 0.03], [0.32, 1.02, -0.71], kit.white),
        box([0.03, 0.5, 0.6], [-0.785, 0.9, 0.2], kit.white),
        drum(0.47, 0.5, 1.02, [0, 2.06, 0], kit.foil),
        drum(0.56, 0.56, 0.07, [0, 1.58, 0], kit.silver),
        drum(0.55, 0.55, 0.06, [0, 2.56, 0], kit.silver),
        panel(kit, 1.42, 1.95, [0, 1.12, 0.92]),
        rod([-0.4, 1.3, 0.7], [-0.4, 1.3, 0.92], 0.03, kit.silver),
        rod([0.4, 1.3, 0.7], [0.4, 1.3, 0.92], 0.03, kit.silver),
        rod([0.78, 1.35, -0.3], [1.15, 1.5, -0.5], 0.025, kit.silver),
        drum(0.13, 0.05, 0.1, [1.18, 1.52, -0.52], kit.white),
        drum(0.3, 0.36, 0.12, [0, 0.33, 0], kit.silver),
    );
    shaded(carrier);
    const main = engine(kit, dot, [0, 0.32, 0], 1.15);
    carrier.add(main.all);
    const vikram = buildVikram(kit, dot);
    const lander = new THREE.Group().add(vikram.group);
    vikram.group.position.y = 2.62 - BOTTOM;
    vikram.burn(0, 0);
    main.burn(0);
    let alone = false;
    const group = new THREE.Group();
    for (const part of [carrier, lander]) {
        part.position.y = -MIDDLE;
        group.add(part);
    }
    return {
        group,
        /** Its engine; Vikram's own, once it's alone. */
        burn(power: number) {
            main.burn(alone ? 0 : power);
            vikram.burn(alone ? power : 0, alone ? power : 0);
        },
        /** Vikram, this many metres clear of the module that carried it; or by itself, in the middle. */
        part(metres: number, solo = false) {
            alone = solo;
            carrier.visible = !solo;
            lander.position.y = solo ? -3.2 : -MIDDLE + metres;
        },
    };
}

const lettering = () =>
    drawn(512, 512, (g) => {
        g.fillStyle = "#e8e6e1";
        g.fillRect(0, 0, 512, 512);
        // (seams, and a little soot low down)
        for (let y = 0; y < 512; y += 64) {
            g.fillStyle = "rgba(70,70,75,0.28)";
            g.fillRect(0, y, 512, 1.5);
        }
        const soot = g.createLinearGradient(0, 380, 0, 512);
        soot.addColorStop(0, "rgba(60,52,46,0)");
        soot.addColorStop(1, "rgba(60,52,46,0.55)");
        g.fillStyle = soot;
        g.fillRect(0, 380, 512, 132);
        for (const x of [64, 320]) {
            ["#ff9933", "#ffffff", "#138808"].forEach((c, i) => {
                g.fillStyle = c;
                g.fillRect(x, 60 + i * 11, 50, 11);
            });
            g.save();
            g.translate(x + 12, 250);
            g.rotate(-QUARTER);
            g.fillStyle = "#1b2a5c";
            g.font = "700 38px system-ui, sans-serif";
            g.fillText("INDIA", 0, 0);
            g.restore();
        }
    });

/** Half the nose cone, open side toward -x. */
function shell(kit: Kit, skin: THREE.Material) {
    // (straight, then an even curve to the tip)
    const outline = [new THREE.Vector2(2.5, 0), ...Array.from({ length: 29 }, (_, i) => new THREE.Vector2(2.5 * Math.cos((i / 28) * QUARTER) ** 0.8 + 0.01, 5.6 + 5.2 * Math.sin((i / 28) * QUARTER)))];
    const half = new THREE.Group();
    half.add(new THREE.Mesh(new THREE.LatheGeometry(outline, 40, 0, Math.PI), skin));
    const inside = new THREE.Mesh(new THREE.LatheGeometry(outline.map((p) => new THREE.Vector2(p.x * 0.985, p.y * 0.995)), 40, 0, Math.PI), kit.black);
    half.add(inside);
    return half;
}

/** The LVM3 above the air, its boosters gone: core stage firing, cryogenic stage, Chandrayaan-3, and the nose cone coming away in halves. */
export function buildRocket(kit: Kit, dot: THREE.Texture) {
    const skin = new THREE.MeshStandardMaterial({ map: lettering(), roughness: 0.55, metalness: 0.05 });
    const shellSkin = new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.5, side: THREE.DoubleSide });
    const group = new THREE.Group();
    group.add(
        shaded(new THREE.Group().add(
            drum(2, 2, 21, [0, -11, 0], skin),
            drum(2.03, 2.03, 1.6, [0, 0.2, 0], kit.dark),
            drum(2, 2, 10.5, [0, 6.1, 0], kit.white),
            drum(2.02, 2.02, 0.5, [0, 3, 0], kit.dark),
            drum(1.1, 2, 1.7, [0, 12.2, 0], kit.black),
            drum(0.62, 1.1, 0.7, [0, 13.4, 0], kit.silver),
            drum(1.5, 1.95, 0.9, [0, -21.9, 0], kit.dark),
        )),
    );
    const cargo = buildModule(kit, dot);
    cargo.group.position.y = 16;
    group.add(cargo.group);
    const jets = [-0.95, 0.95].map((x) => engine(kit, dot, [x, -22.1, 0], 4.2));
    const plume = flame({ from: 2.2, to: 17, long: 60, strength: 1.5 });
    plume.cone.position.y = -23.6;
    group.add(plume.cone, ...jets.map((j) => j.all));
    const halves = [0, 1].map((i) => {
        const turn = new THREE.Group().add(shell(kit, shellSkin));
        turn.rotation.y = i * Math.PI;
        group.add(turn);
        return turn.children[0];
    });
    return {
        group,
        burn(power: number) {
            jets.forEach((j) => j.burn(power));
            plume.burn(power);
        },
        /** The nose cone: on (0), to well clear (1). */
        open(much: number) {
            for (const half of halves) {
                half.position.set(0, 12.6 - much * much * 34, much * 3.4 + much * much * 9);
                half.rotation.set(much * 0.5 + much * much * 0.9, 0, 0);
            }
        },
        dispose() {
            skin.map?.dispose();
        },
    };
}

/** Mangalyaan: a gold cube 1.5 m across, its three-panel wing and its big dish. */
export function buildMangalyaan(kit: Kit, dot: THREE.Texture): Craft {
    const group = new THREE.Group();
    group.add(box([1.5, 1.5, 1.5], [0, 0, 0], kit.foil), rod([0.75, 0, 0], [1.2, 0, 0], 0.05, kit.silver), drum(0.42, 0.5, 0.2, [0, -0.84, 0], kit.silver));
    for (const i of [0, 1, 2]) group.add(panel(kit, 1.4, 1.8, [1.95 + i * 1.48, 0, 0]));
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(1.5, 40, 16, 0, Math.PI * 2, 0, 0.82), new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.6, side: THREE.DoubleSide }));
    // (its middle against the cube's side, open outward)
    bowl.rotation.z = -QUARTER;
    bowl.position.x = -2.3;
    const dish = new THREE.Group().add(bowl, rod([-0.8, 0, 0], [-1.5, 0, 0], 0.035, kit.silver));
    group.add(dish, rod([0.3, 0.75, 0.4], [0.3, 1.5, 0.4], 0.02, kit.silver), box([0.3, 0.3, 0.3], [-0.3, 0.88, 0.35], kit.black));
    shaded(group);
    const main = engine(kit, dot, [0, -0.92, 0], 1.1);
    main.burn(0);
    group.add(main.all);
    return { group, burn: main.burn };
}

/** Aditya-L1: its telescopes on top, facing the Sun, and a wing of solar panels to either side. */
export function buildAditya(kit: Kit, dot: THREE.Texture): Craft {
    const group = new THREE.Group();
    group.add(box([1.1, 0.95, 1.1], [0, 0, 0], kit.foil), box([0.36, 0.42, 1], [-0.28, 0.66, 0], kit.foil), box([0.3, 0.3, 0.62], [0.2, 0.6, 0.1], kit.black), drum(0.1, 0.1, 0.3, [0.42, 0.62, -0.3], kit.white), drum(0.3, 0.36, 0.16, [0, -0.54, 0], kit.silver));
    for (const s of [-1, 1]) {
        group.add(rod([s * 0.55, 0.1, 0], [s * 0.95, 0.1, 0], 0.04, kit.silver));
        for (const i of [0, 1]) {
            const wing = panel(kit, 1.05, 1.5, [0, 0, 0]);
            wing.rotation.x = -QUARTER;
            wing.position.set(s * (1.5 + i * 1.12), 0.1, 0);
            group.add(wing);
        }
    }
    group.add(rod([0, -0.1, -0.55], [0, -0.1, -3.4], 0.025, kit.silver), box([0.12, 0.12, 0.12], [0, -0.1, -3.4], kit.black));
    shaded(group);
    const main = engine(kit, dot, [0, -0.6, 0], 1);
    main.burn(0);
    group.add(main.all);
    return { group, burn: main.burn };
}
