import * as THREE from "three";
import { buildEarth } from "@/app/arcade/earth";
import { glowTexture, spaceEnvironment, starPoints } from "@/app/arcade/space";
import { buildWorld } from "@/app/arcade/worlds";
import { renderSunDisc } from "@/lib/sun-disc";
import { freeKit, materials } from "./craft-parts";
import { buildAditya, buildMangalyaan, buildModule } from "./crafts";
import { buildLanding, buildSun } from "./landing-scene";
import { MOON_DIST, RADIUS, type Mission, type Scene } from "./missions";
import { buildMoon } from "./moon";
import { CROSSING, earlier, EARTH_OUT, MARS_OUT, middleOf, tallness, wayOf, type Now, type P3, type Way } from "./replay-ways";
import { buildTrail, type Trail } from "./trail";

// The replay's pictures (./journeys.tsx), two of them on one canvas: the whole orbit
// from far off, to scale, and the view from just beside the spacecraft, the worlds
// behind it as big as they'd look from there. Distances are thousands of km, scaled so
// that half the picture's height is 1.

const V = (p: P3) => new THREE.Vector3(...p);
const STANDS: Scene[] = ["moon"]; // (orbits over the poles, so seen standing up; the rest lie flat)
const onto = (scene: Scene, [x, y, z]: P3): P3 => (STANDS.includes(scene) ? [x, y, z] : [x, z, -y]);
const SUNS: Record<Scene, P3> = { earth: [-0.62, 0.34, 0.7], moon: [-0.78, 0.1, 0.62], mars: [-0.6, 0.3, 0.74], sun: [0, 0.3, 1], l1: [-1, 0.08, 0.16] };
// (they'd be specks otherwise, and it says so)
const [BIG_SUN, BIG_WORLD] = [20, 900];

// The far view's layout: how much of its width the orbit takes, where its middle is
// across it, and how much lower it sits, clear of the smaller view in the corner
const LAYOUT: Record<Scene, [wide: number, middle: number, lower: number]> = { earth: [0.6, 0.33, -0.26], moon: [0.4, 0.37, -0.05], mars: [0.46, 0.42, -0.3], sun: [0.46, 0.5, -0.12], l1: [0.62, 0.74, -0.24] };

export type Label = { text: string; x: number; y: number; colour: string; dx?: number; dy?: number; align?: CanvasTextAlign };
export type Rect = { x: number; y: number; w: number; h: number };
type View = { mission: Mission; si: number; scene: Scene; /** km from edge to middle */ view: number; t: number; fade: number };

function buildWorlds(renderer: THREE.WebGLRenderer, root: THREE.Group, sharp: boolean, changed: () => void) {
    const lit = { earth: new THREE.Vector3(), moon: new THREE.Vector3(), mars: new THREE.Vector3() };
    const earth = buildEarth(renderer, RADIUS.earth / 1000, lit.earth, true);
    const tilt = new THREE.Group().add(earth.group);
    const air = (earth.group.children[1] as THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>).material.uniforms;
    // India to the front, the poles leaning as they do
    earth.earth.rotation.y = -2.9;
    earth.earth.rotation.z = 0.2;
    const moon = buildMoon(renderer, RADIUS.moon / 1000, lit.moon, sharp, changed);
    const mars = buildWorld(renderer, "mars", RADIUS.mars / 1000, lit.mars);
    const disc = new THREE.CanvasTexture(renderSunDisc(512));
    disc.colorSpace = THREE.SRGBColorSpace;
    const dot = glowTexture();
    const flare = (map: THREE.Texture, colour: number, additive: boolean) => new THREE.Sprite(new THREE.SpriteMaterial({ map, color: colour, transparent: true, depthWrite: false, toneMapped: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    const sun = new THREE.Group().add(flare(dot, 0xffb35c, true), flare(disc, 0xffffff, false));
    sun.children[0].scale.setScalar(6.4);
    sun.children[1].scale.setScalar(2);
    root.add(tilt, moon.group, mars.group, sun);
    // (not before the half-size one is in)
    const sharpening = sharp
        ? window.setInterval(() => {
              if (!earth.ready()) return;
              window.clearInterval(sharpening);
              earth.sharpen(changed);
          }, 4000)
        : undefined;
    return {
        lit,
        earth: tilt,
        turn: earth.earth,
        moon: moon.group,
        mars: mars.group,
        sun,
        dot,
        /** The Earth's air, by how big it's drawn, and thinner from low over it. */
        breathe(size: number, low: number) {
            tilt.getWorldPosition(air.uCenter.value as THREE.Vector3);
            air.uR.value = size;
            air.uH.value = size * THREE.MathUtils.lerp(0.012, 0.0018, low);
        },
        dispose() {
            window.clearInterval(sharpening);
            earth.dispose();
            moon.dispose();
            mars.dispose();
            disc.dispose();
            dot.dispose();
        },
    };
}

/** The three spacecraft, close up, in metres. */
function buildCloseUp(renderer: THREE.WebGLRenderer, dot: THREE.Texture) {
    const kit = materials();
    const scene = new THREE.Scene();
    const module = buildModule(kit, dot);
    const crafts = { "chandrayaan-3": module, mangalyaan: buildMangalyaan(kit, dot), "aditya-l1": buildAditya(kit, dot) } as Record<string, { group: THREE.Group; burn: (p: number) => void }>;
    const sun = buildSun();
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 60 });
    sun.shadow.camera.updateProjectionMatrix();
    const back = new THREE.HemisphereLight(0x223, 0xffffff, 0.7);
    scene.add(sun, sun.target, back, ...Object.values(crafts).map((c) => c.group));
    scene.environmentIntensity = 1.8;
    const skies = Object.fromEntries((Object.keys(SUNS) as Scene[]).map((k) => [k, spaceEnvironment(renderer, V(SUNS[k]), { dir: new THREE.Vector3(0, -1, 0), colour: new THREE.Color(0.2, 0.21, 0.23), cos: 0.1 })]));
    return {
        scene,
        set(v: View, now: Now, points: THREE.Quaternion, out: THREE.Vector3) {
            const { steps, id } = v.mission;
            const parted = steps.findIndex((s) => s.kind === "separate");
            if (id === "chandrayaan-3") module.part(v.si === parted ? Math.min(2.4, Math.max(0, v.t - 1.2) * 0.4) : 0, v.si > parted);
            for (const [k, c] of Object.entries(crafts)) c.group.visible = k === id;
            crafts[id].group.quaternion.copy(points);
            crafts[id].burn(now.burn);
            sun.position.copy(V(SUNS[v.scene])).normalize().multiplyScalar(24);
            back.position.copy(out);
            scene.environment = skies[v.scene].texture;
        },
        dispose() {
            freeKit(kit);
            sun.dispose();
            Object.values(skies).forEach((s) => s.dispose());
            scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        },
    };
}

/** The lines of one step: its own, and those before it. */
function buildLines(root: THREE.Group) {
    let key = "";
    let way: Way | null = null;
    let truly: Way | null = null;
    let own: Trail | null = null;
    let all: Trail[] = [];
    const clear = () => {
        for (const t of all) {
            root.remove(t.line);
            t.line.geometry.dispose();
            t.material.dispose();
        }
        all = [];
    };
    const line = (scene: Scene, points: P3[], options?: Parameters<typeof buildTrail>[1]) => {
        const t = buildTrail(points.map((p) => V(onto(scene, p))), options);
        root.add(t.line);
        all.push(t);
        return t;
    };
    const ring = (r: number, colour: number): P3[] | void => {
        const t = line("earth", Array.from({ length: 181 }, (_, i): P3 => [Math.cos((i / 90) * Math.PI) * r, Math.sin((i / 90) * Math.PI) * r, 0]), { colour, width: 1 });
        t.show(0, 0, 1, 0.3);
    };
    const build = (v: View) => {
        clear();
        const st = v.mission.steps[v.si];
        way = st.scene === v.scene ? wayOf(st) : null;
        truly = st.scene === v.scene ? wayOf(st, true) : null;
        if (!way) return;
        if (v.scene === "l1" || (v.scene === "earth" && st.view > 150000)) ring(MOON_DIST / 1000, 0x94a3b8);
        if (v.scene === "sun") {
            ring(EARTH_OUT / 1000, 0x7dd3fc);
            ring(MARS_OUT / 1000, 0xfdba74);
        }
        for (const s of earlier(v.mission, v.si)) {
            const w = wayOf({ ...s, view: st.view });
            if (w) line(v.scene, w.points, { width: 1 }).show(0, 0, 1, 0.16);
        }
        own = line(v.scene, way.points, { closed: way.closed, width: 1.6 });
    };
    return {
        get all() {
            return all;
        },
        follow(v: View, w: number, h: number) {
            const k = `${v.mission.id} ${v.si} ${v.scene}`;
            if (k !== key) {
                key = k;
                build(v);
            }
            all.forEach((t) => t.material.resolution.set(w, h));
            if (!way || !truly) return null;
            const now = way.now(v.t);
            own!.show(now.head, 0.95, way.closed ? 0.26 : 0.6, 0.26);
            // (where it's drawn, and where it really is, for the view from beside it)
            return { drawn: now, real: truly.now(v.t) };
        },
        clear,
    };
}

export function buildReplay(canvas: HTMLCanvasElement, changed: () => void) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setScissorTest(true);
    renderer.shadowMap.enabled = true;
    const phone = window.innerWidth < 768;
    const scene = new THREE.Scene();
    const root = new THREE.Group();
    const stars = starPoints(100, new THREE.LoadingManager(changed));
    scene.add(root, stars);
    const worlds = buildWorlds(renderer, root, !phone, changed);
    const lines = buildLines(root);
    const close = buildCloseUp(renderer, worlds.dot);
    const light = (colour: number, size: number) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: worlds.dot, color: colour, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        s.scale.setScalar(size);
        scene.add(s);
        return s;
    };
    const [halo, flare, craft, carrier] = [light(0xa8cfff, 0.028), light(0xffa257, 0.04), light(0xffffff, 0.013), light(0xcbd5e1, 0.012)];
    const far = light(0xfff1d6, 0.05); // the Sun, as it is from there
    const map = new THREE.PerspectiveCamera(24, 1, 0.01, 400);
    const chase = new THREE.PerspectiveCamera(32, 1, 0.001, 400);
    let landing: ReturnType<typeof buildLanding> | null = null;
    let turnedAt = performance.now();

    /** Where the worlds are and how big, \`true\` to their size or enlarged to be seen. */
    const place = (v: View, now: Now, real: boolean) => {
        const st = v.mission.steps[v.si];
        const { lit, earth, moon, mars, sun } = worlds;
        const middle = middleOf(v.scene);
        earth.visible = v.scene !== "moon" && v.scene !== "mars";
        moon.visible = v.scene === "moon" || (v.scene === "earth" && st.kind === "transfer");
        mars.visible = v.scene === "mars" || v.scene === "sun";
        sun.visible = v.scene === "sun";
        for (const w of [earth, moon, mars]) w.position.set(0, 0, 0);
        const day = V(SUNS[v.scene]);
        for (const l of Object.values(lit)) l.copy(day);
        const grown = v.scene === "sun" && !real ? BIG_WORLD : 1;
        earth.scale.setScalar(grown);
        mars.scale.setScalar(grown);
        if (moon.visible && middle === "earth") moon.position.x = (RADIUS.earth + st.orbit![1] + RADIUS.moon) / 1000;
        if (v.scene !== "sun") return;
        // both planets where they were: Mars gets there as it does
        const days = (now.done ?? 0) * CROSSING;
        const at = (turns: number, r: number) => V(onto("sun", [(Math.cos(turns * Math.PI * 2) * r) / 1000, (Math.sin(turns * Math.PI * 2) * r) / 1000, 0]));
        earth.position.copy(at(days / 365.25, EARTH_OUT));
        mars.position.copy(at(0.5 - (CROSSING - days) / 687, MARS_OUT));
        lit.earth.copy(earth.position).negate();
        lit.mars.copy(mars.position).negate();
        sun.scale.setScalar(696 * (real ? 1 : BIG_SUN));
    };

    /** The scale and middle of the far view, in this rectangle. */
    const fit = (v: View, r: Rect, wideOpen: boolean) => {
        const stands = STANDS.includes(v.scene);
        const [wide, middle] = LAYOUT[v.scene];
        const px = Math.min(r.w * wide, r.h * (stands ? 0.41 : 0.8)) / v.view; // pixels to a km
        const unit = 2 / r.h;
        root.scale.setScalar(px * 1000 * unit);
        // (lower in the larger view, clear of the smaller one in its corner)
        root.position.set((middle - 0.5) * r.w * unit, wideOpen ? LAYOUT[v.scene][2] : 0, 0);
        root.updateMatrixWorld(true);
        return px;
    };
    const paint = (r: Rect, h: number, draw: () => void) => {
        renderer.setViewport(r.x, h - r.y - r.h, r.w, r.h);
        renderer.setScissor(r.x, h - r.y - r.h, r.w, r.h);
        renderer.clear();
        draw();
    };
    const lights = [halo, flare, craft, carrier];

    const drawMap = (v: View, now: Now, r: Rect) => {
        const stands = STANDS.includes(v.scene);
        const drift = Math.sin(performance.now() / 9000) * 0.09;
        const [a, e] = stands ? [0.38 + drift, 0.2] : [drift, v.scene === "sun" ? 0.72 : 0.5];
        const off = 1 / Math.tan((map.fov * Math.PI) / 360);
        map.aspect = r.w / r.h;
        map.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(off);
        map.lookAt(0, 0, 0);
        map.updateProjectionMatrix();
        map.updateMatrixWorld();
        place(v, now, false);
        root.updateMatrixWorld(true);
        worlds.breathe((RADIUS.earth / 1000) * worlds.earth.scale.x * root.scale.x, 0);
        const here = root.localToWorld(V(onto(v.scene, now.at)));
        for (const s of [halo, flare, craft]) s.position.copy(here);
        flare.material.opacity = now.burn * 0.85;
        halo.material.opacity = 0.45;
        lines.all.forEach((t) => (t.line.visible = true));
        lights.forEach((s) => (s.visible = true));
        far.visible = false;
        stars.position.copy(map.position);
        // the module that brought Vikram, still going round
        const parted = v.mission.steps.findIndex((s) => s.kind === "separate");
        carrier.visible = parted >= 0 && v.si >= parted && v.scene === "moon";
        if (carrier.visible) {
            const w = wayOf(v.mission.steps[parted])!;
            carrier.position.copy(root.localToWorld(V(onto(v.scene, w.now(v.si === parted ? v.t + Math.min(0.35, v.t * 0.08) : v.t + 4).at))));
        }
        renderer.toneMappingExposure = v.scene === "moon" ? 0.85 : 1;
        renderer.render(scene, map);
    };

    const drawClose = (v: View, now: Now, r: Rect, large: boolean) => {
        place(v, now, true);
        root.updateMatrixWorld(true);
        const middle = v.scene === "sun" ? new THREE.Vector3() : V(onto(v.scene, [0, 0, 0]));
        const local = V(onto(v.scene, now.at));
        const on = V(onto(v.scene, now.next)).sub(local).normalize();
        const out = local.clone().sub(middle).normalize();
        const R = RADIUS[middleOf(v.scene)] / 1000;
        const high = Math.max(0.05, local.distanceTo(middle) - R);
        const low = Math.exp(-high / (0.5 * R));
        const up = new THREE.Vector3(0, 1, 0);
        // far out, the world it left behind it, to one side; low down, its horizon under it
        const side = on.clone().cross(out).normalize();
        const away = out.clone().applyAxisAngle(up, STANDS.includes(v.scene) ? 0 : -0.2).addScaledVector(side, STANDS.includes(v.scene) ? 0.22 : 0).addScaledVector(up, 0.07).normalize();
        const level = side.clone().multiplyScalar(0.92).addScaledVector(on, -0.3).addScaledVector(out, 0.36).normalize();
        const eye = away.lerp(level, low).normalize();
        const sky = up.clone().lerp(out, low).normalize();
        chase.up.copy(sky);
        chase.position.copy(eye);
        chase.lookAt(0, 0, 0);
        chase.aspect = r.w / r.h;
        chase.fov = 32 * THREE.MathUtils.clamp(r.h / r.w, 1, 1.6); // (a wider lens in a narrow picture, so the craft fits)
        chase.near = Math.max(1e-6, high * root.scale.x * 0.12);
        chase.far = 400;
        chase.position.copy(root.localToWorld(local.clone()));
        chase.updateProjectionMatrix();
        worlds.breathe(R * root.scale.x, low);
        const tail = lines.all.map((t) => t.line.visible);
        lines.all.forEach((t) => (t.line.visible = false));
        lights.forEach((s) => (s.visible = false));
        stars.position.copy(chase.position);
        far.visible = v.scene !== "sun";
        far.position.copy(V(SUNS[v.scene])).normalize().multiplyScalar(90).add(chase.position);
        renderer.toneMappingExposure = 1;
        renderer.render(scene, chase);
        lines.all.forEach((t, i) => (t.line.visible = tail[i]));

        // the craft over it: along its way (back, when it brakes); Aditya with its telescopes to the Sun
        const sunward = v.mission.steps[v.si].kind === "halo";
        const y = sunward ? V(SUNS[v.scene]).normalize() : on.clone().multiplyScalar(now.braking ? -1 : 1);
        if (Math.abs(y.dot(eye)) > 0.8) y.addScaledVector(side, 0.9).normalize();
        // (Mangalyaan's one wing faces the Sun)
        const day = v.scene === "sun" ? out.clone().negate() : V(SUNS[v.scene]);
        const x = v.mission.id === "mangalyaan" ? y.clone().cross(day).normalize() : eye.clone().addScaledVector(y, -eye.dot(y)).normalize().applyAxisAngle(y, sunward || v.mission.id === "aditya-l1" ? 1.25 : 0.6);
        close.set(v, now, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))), out);
        chase.near = 1;
        chase.far = 60;
        chase.position.copy(eye).multiplyScalar(v.mission.id === "mangalyaan" ? 17 : 13);
        // (large, it's a little lower and to the left, clear of the smaller view)
        if (large) chase.setViewOffset(r.w, r.h, r.w * 0.05, -r.h * 0.08, r.w, r.h);
        chase.updateProjectionMatrix();
        renderer.autoClear = false;
        renderer.clearDepth();
        renderer.render(close.scene, chase);
        renderer.autoClear = true;
        chase.clearViewOffset();
    };

    /** The names of things in the far view, where they are. */
    const names = (v: View, now: Now, r: Rect, px: number): Label[] => {
        const list: Label[] = [];
        const spot = (p: THREE.Vector3, text: string, colour: string, more: Partial<Label> = {}) => {
            const s = p.clone().project(map);
            list.push({ text, colour, x: r.x + ((s.x + 1) / 2) * r.w, y: r.y + ((1 - s.y) / 2) * r.h, ...more });
        };
        const world = (o: THREE.Object3D, km: number, text: string) => spot(o.getWorldPosition(new THREE.Vector3()), text, "rgba(226,232,240,0.85)", { dy: -Math.max(4, km * px) - 8, align: "center" });
        if (worlds.earth.visible) world(worlds.earth, RADIUS.earth * worlds.earth.scale.x, "Earth");
        if (worlds.moon.visible) world(worlds.moon, RADIUS.moon, "Moon");
        if (worlds.mars.visible) world(worlds.mars, RADIUS.mars * worlds.mars.scale.x, "Mars");
        if (worlds.sun.visible) world(worlds.sun, 696000 * BIG_SUN, "Sun");
        if (v.scene === "l1") spot(root.localToWorld(V(onto("l1", [-1500, 0, 0]))), "L1", "rgba(251,191,36,0.95)", { dy: 4, align: "center" });
        const parted = v.mission.steps.findIndex((s) => s.kind === "separate");
        if (carrier.visible) spot(carrier.position, "Propulsion module", "rgba(203,213,225,0.9)", { dx: 10, dy: 16 });
        if (parted >= 0 && v.si >= parted) spot(craft.position, now.done === 1 ? "Shiv Shakti point" : "Vikram", "rgba(253,230,138,0.95)", { dx: 10, dy: -8 });
        return list;
    };

    return {
        /** Paints both views in their rectangles; returns the far one's names and its scale, in pixels to a km. */
        draw(v: View, size: { w: number; h: number }, far_: Rect, near: Rect) {
            const small = near.w * near.h < far_.w * far_.h;
            const both = lines.follow(v, far_.w, far_.h);
            if (!both) return null;
            const { drawn: now, real } = both;
            const st = v.mission.steps[v.si];
            const px = fit(v, far_, small);
            // (by the clock, not the frame: a screen that draws more often turns it no faster)
            const drawnAt = performance.now();
            worlds.turn.rotation.y += 0.054 * Math.min(0.1, (drawnAt - turnedAt) / 1000);
            turnedAt = drawnAt;
            const views: [Rect, () => void][] = [
                [far_, () => drawMap(v, now, far_)],
                [
                    near,
                    () => {
                        if (st.kind !== "land") return drawClose(v, real, near, !small);
                        landing ??= buildLanding(renderer, changed);
                        landing.resize(near.w, near.h, false);
                        if (landing.ready()) landing.draw(now.done!);
                    },
                ],
            ];
            // (the smaller one last, over the other)
            if (!small) views.reverse();
            for (const [r, draw] of views) paint(r, size.h, draw);
            return { names: names(v, now, far_, px), px, now, tall: tallness(st) };
        },
        resize(w: number, h: number) {
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2));
            renderer.setSize(w, h, false);
        },
        dispose() {
            lines.clear();
            worlds.dispose();
            close.dispose();
            landing?.dispose();
            scene.traverse((o) => {
                const m = o as THREE.Mesh;
                m.geometry?.dispose();
                if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => q.dispose());
            });
            renderer.dispose();
            renderer.forceContextLoss();
        },
    };
}
