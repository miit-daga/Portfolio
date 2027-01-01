import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { buildEarth } from "@/app/arcade/earth";
import { starPoints } from "@/app/arcade/space";
import { sun as sunAt } from "@/lib/iss-pass";
import type { Category } from "@/lib/isro/satellites";
import { keepsPace, lapOf, placeAt, R_KM, RAD, starsTurn, toScene, whereAt, type Live } from "./orbits";
import { buildClose } from "./satellites-close";
import { buildLights, buildLoops, buildMarks, buildMoonlight, buildTails, colourOf } from "./satellites-lights";
import { buildTrail, type Trail } from "./trail";

// The picture on the live globe (./satellites-globe.tsx): the Earth under the real Sun,
// each satellite a point of light with the way it has come fading out behind it, and
// the one that's picked seen from just beside it, in a corner. It draws a frame only
// when something has moved by as much as a fraction of a pixel, or been touched.

/** What the page sets and the scene reads, every frame. */
export type Wish = { selected: number | null; hidden: Set<Category>; speed: number; zoom: "ring" | "close"; me: { lat: number; lon: number } | null; simT: number; last: number; close: boolean };
type Hooks = { pick: (what: number | "you" | null) => void; hover: (norad: number | null, x: number, y: number) => void; tick: (date: Date) => void };

export const INSET = { share: 0.36, tall: 0.4, edge: 12 };
const GEO_RING = 6.6107;
// how far off it opens, with the whole ring in sight (components/ui/arrival.tsx glides its Earth to this size), and close in
const [WHOLE, CLOSE] = [15.5, 3.4];
/** Throws where there's no WebGL. */
export function buildSatellites(el: HTMLElement, live: Live[], wish: { current: Wish }, hooks: Hooks) {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    const canvas = renderer.domElement;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.setScissorTest(true);
    canvas.style.cssText = "display:block;width:100%;height:100%";
    el.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 200);
    let [redraw, starsIn] = [true, false];
    const stars = starPoints(90, new THREE.LoadingManager(() => (starsIn = redraw = true)));
    // the Earth, lit by the real Sun (its direction, Earth-fixed)
    const sunDir = new THREE.Vector3(1, 0, 0);
    const earth = buildEarth(renderer, 1, sunDir, true);
    const air = (earth.group.children[1] as THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>).material.uniforms;
    const t0 = wish.current.simT;
    const lights = buildLights(live);
    const tails = buildTails(live, t0);
    const loops = buildLoops(live, t0);
    const marks = buildMarks();
    // (what lies among the stars, turned against the Earth)
    const sky = new THREE.Group().add(tails.lines);
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 240 }, (_, i) => placeAt(0, i * 1.5, GEO_RING))), new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.17, depthWrite: false }));
    scene.add(stars, earth.group, buildMoonlight(earth.earth, sunDir), ring, loops.group, sky, lights.points, marks.picked, marks.home);
    const close = buildClose(renderer, scene, sunDir);

    const controls = new OrbitControls(camera, canvas);
    Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 1.4, maxDistance: 40, rotateSpeed: 0.7 });
    // looking at India to start with, a little from above
    camera.position.copy(placeAt(22, 80, WHOLE));

    let [w, h] = [1, 1];
    const fit = () => {
        [w, h] = [el.clientWidth, el.clientHeight];
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        redraw = true;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);

    // Its half-size pictures are all a screen can show from where it opens. The full
    // ones come at the first sign of a closer look: the mouse over it, a wheel, two
    // fingers, a button, one picked, or already close
    let [sharpened, wantSharp] = [false, false];
    const sharpen = () => {
        // (once the first ones are in: they go into the same textures)
        if (sharpened || !earth.ready()) return;
        sharpened = true;
        earth.sharpen(() => (redraw = true));
    };
    const onIntent = (e: Event) => {
        if (e.type === "touchstart" ? (e as TouchEvent).touches.length > 1 : (e as PointerEvent).pointerType !== "touch" || !!(e.target as Element).closest("button")) wantSharp = true;
    };
    const intents = ["pointerover", "pointerdown", "touchstart", "wheel", "focusin"] as const;
    intents.forEach((k) => el.parentElement?.addEventListener(k, onIntent, { passive: true }));

    // Which one is under the pointer: the nearest on the screen within a few pixels, not behind the Earth
    const v = new THREE.Vector3();
    const behindEarth = (p: THREE.Vector3) => {
        const ray = p.clone().sub(camera.position);
        const far = ray.length();
        ray.divideScalar(far);
        const along = -camera.position.dot(ray);
        return along > 0 && along < far && camera.position.clone().addScaledVector(ray, along).length() < 0.995;
    };
    const onScreen = (p: THREE.Vector3) => {
        v.copy(p).project(camera);
        if (v.z > 1) return null; // (behind the eye, it would come out mirrored)
        return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    };
    const under = (e: PointerEvent) => {
        // (with the close view large, the globe's satellites aren't where the pointer is)
        if (wish.current.close && wish.current.selected !== null) return null;
        const r = canvas.getBoundingClientRect();
        const [x, y] = [e.clientX - r.left, e.clientY - r.top];
        let best: { norad: number; x: number; y: number } | null = null;
        let within = e.pointerType === "touch" ? 26 : 15;
        live.forEach((l, i) => {
            if (!lights.seen[i]) return;
            const p = new THREE.Vector3().fromArray(lights.pos, i * 3);
            if (behindEarth(p)) return;
            const s = onScreen(p);
            if (!s) return;
            const d = Math.hypot(s.x - x, s.y - y);
            if (d < within) [within, best] = [d, { norad: l.sat.norad, ...s }];
        });
        const home = marks.home.visible && !behindEarth(marks.home.position) ? onScreen(marks.home.position) : null;
        return { best: best as { norad: number; x: number; y: number } | null, you: !!home && Math.hypot(home.x - x, home.y - y) < 14 };
    };
    let downAt: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
        downAt = { x: e.clientX, y: e.clientY };
        hooks.hover(null, 0, 0);
    };
    const onUp = (e: PointerEvent) => {
        const moved = !downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5;
        downAt = null;
        if (moved) return;
        const found = under(e);
        if (!found) return;
        const { best, you } = found;
        // (your own marker says so, rather than doing nothing)
        hooks.pick(best?.norad ?? (you ? "you" : null));
    };
    const onMove = (e: PointerEvent) => {
        if (downAt || e.pointerType === "touch") return;
        const best = under(e)?.best;
        canvas.style.cursor = best ? "pointer" : "";
        hooks.hover(best?.norad ?? null, best?.x ?? 0, best?.y ?? 0);
    };
    const onLeave = () => hooks.hover(null, 0, 0);
    const listens = { pointerdown: onDown, pointerup: onUp, pointermove: onMove, pointerleave: onLeave };
    for (const [k, f] of Object.entries(listens)) canvas.addEventListener(k, f as EventListener);

    /** Every satellite, now. */
    const placeAll = (s: Wish, date: Date) => {
        live.forEach((l, i) => {
            const at = s.hidden.has(l.sat.category) ? null : whereAt(l.rec, date);
            lights.seen[i] = 0;
            if (!at) return;
            toScene(at.ecf, v).toArray(lights.pos, i * 3);
            const to = v.dot(sunDir);
            lights.seen[i] = to < 0 && v.addScaledVector(sunDir, -to).length() < 1 ? 0.25 : 1;
        });
        lights.geo.attributes.position.needsUpdate = lights.geo.attributes.seen.needsUpdate = true;
    };

    let orbit: { norad: number; trail: Trail; at: number; lap: number } | null = null;
    const dropOrbit = () => {
        if (!orbit) return;
        orbit.trail.line.removeFromParent();
        orbit.trail.line.geometry.dispose();
        orbit.trail.material.dispose();
        orbit = null;
    };
    /** The picked one's ring, and its whole orbit with the light running round it. */
    const markPicked = (s: Wish) => {
        const i = live.findIndex((l) => l.sat.norad === s.selected);
        const on = i >= 0 && lights.seen[i] > 0;
        marks.picked.visible = on;
        if (!on) return void dropOrbit();
        const l = live[i];
        marks.picked.position.fromArray(lights.pos, i * 3);
        if (!orbit || orbit.norad !== s.selected || Math.abs(s.simT - orbit.at) > 25 * 60_000) {
            dropOrbit();
            const trail = buildTrail(lapOf(l, s.simT, 260), { closed: true, width: 1.8, colour: colourOf(l).lerp(new THREE.Color(1, 1, 1), 0.35).getHex() });
            sky.add(trail.line);
            orbit = { norad: l.sat.norad, trail, at: s.simT, lap: l.periodMin * 60_000 };
        }
        const round = (s.simT - orbit.at) / orbit.lap;
        orbit.trail.material.resolution.set(w, h);
        orbit.trail.show(round - Math.floor(round), 1, 0.2, 0.28);
    };

    let wantDist: number | null = null;
    let lastZoom = wish.current.zoom;
    /** The zoom buttons: glides in or out along the current view. */
    const glide = (s: Wish) => {
        if (s.zoom !== lastZoom) {
            lastZoom = s.zoom;
            wantDist = s.zoom === "close" ? CLOSE : WHOLE;
        }
        if (wantDist === null) return;
        const d = camera.position.length();
        const nd = d + (wantDist - d) * 0.12;
        camera.position.multiplyScalar(nd / d);
        if (Math.abs(nd - wantDist) < 0.01) wantDist = null;
    };

    const view = (x: number, y: number, vw: number, vh: number) => {
        renderer.setViewport(x, y, vw, vh);
        renderer.setScissor(x, y, vw, vh);
    };
    const paintGlobe = (vw: number, vh: number) => {
        camera.aspect = vw / vh;
        camera.updateProjectionMatrix();
        air.uH.value = 0.012;
        // (smaller in a small window, and larger as you come in)
        lights.size(THREE.MathUtils.clamp(vh / 26, 11, 24) * renderer.getPixelRatio() * THREE.MathUtils.clamp(1.25 - camera.position.length() * 0.02, 0.85, 1.2));
        stars.position.set(0, 0, 0);
        renderer.render(scene, camera);
    };
    const paintClose = (l: Live, s: Wish, vw: number, vh: number) => {
        const hid = [ring, loops.group, sky, lights.points, marks.picked, marks.home].map((o) => [o, o.visible] as const);
        hid.forEach(([o]) => (o.visible = false));
        air.uH.value = keepsPace(l) ? 0.012 : 0.0022;
        close.draw(l, s.simT, vw / vh, stars);
        hid.forEach(([o, was]) => (o.visible = was));
    };
    const paint = (s: Wish) => {
        const picked = live.find((l) => l.sat.norad === s.selected);
        const [iw, ih] = [Math.round(w * INSET.share), Math.round(h * INSET.tall)];
        // (the corner one at the bottom right; whichever is picked for it is drawn last, over the other)
        const corner = [w - INSET.edge - iw, INSET.edge, iw, ih] as const;
        view(0, 0, w, h);
        if (picked && s.close) paintClose(picked, s, w, h);
        else paintGlobe(w, h);
        if (!picked) return;
        view(...corner);
        if (s.close) paintGlobe(iw, ih);
        else paintClose(picked, s, iw, ih);
    };

    // At live speed with nobody turning it, nothing on the globe moves by as much as a
    // pixel for a good while: so a frame is drawn only when something has changed, or a
    // satellite (7.6 km/s at the fastest) may have moved a quarter of a pixel, and at
    // least four times a second (the one seen from close by moves faster: thirty)
    let [raf, drawnAt, tickAt, settledAt, seenHere] = [0, 0, 0, 0, true];
    let pixels = Infinity; // how many the nearest thing moves on screen, moving an Earth radius
    const drawnFrom = new THREE.Vector3();
    let drawn: Partial<Wish> = {};
    const still = (s: Wish, t: number) => {
        const same = (["selected", "hidden", "me", "close"] as const).every((k) => s[k] === drawn[k]) && s.zoom === lastZoom;
        const turned = camera.position.distanceTo(drawnFrom) * pixels > 0.1;
        const wait = s.selected !== null ? 33 : Math.min(250, (0.25 / ((7.6 / R_KM) * pixels)) * 1000);
        const moving = redraw || turned || !same || s.speed !== 1 || wantDist !== null;
        const due = !settledAt || t - settledAt < 1000 || t - tickAt > 500 || t - drawnAt >= wait;
        return !moving && !due;
    };
    const loop = () => {
        raf = 0;
        if (!seenHere) return;
        raf = requestAnimationFrame(loop);
        const t = performance.now();
        const s = wish.current;
        // (after a long absence, a hidden tab's say, only the time that really passed is added)
        s.simT += (t - s.last) * (t - s.last > 1000 ? Math.min(1, s.speed) : s.speed);
        s.last = t;
        if (wantSharp || s.selected !== null || camera.position.length() < 8) sharpen();
        if (!settledAt && starsIn && earth.ready()) settledAt = t;
        // (this also carries on the glide after a drag)
        controls.update();
        if (still(s, t)) return;
        redraw = false;
        drawnAt = t;
        drawnFrom.copy(camera.position);
        drawn = { selected: s.selected, hidden: s.hidden, me: s.me, close: s.close };
        const date = new Date(s.simT);
        const { dec, lon } = sunAt(date);
        placeAt(dec / RAD, lon / RAD, 1, sunDir);
        sky.rotation.y = starsTurn(s.simT);
        placeAll(s, date);
        // (from far off they crowd into a band, so each is fainter)
        tails.draw(s.simT, s.hidden, (s.selected === null ? 1 : 0.45) * THREE.MathUtils.clamp(1.2 - camera.position.length() * 0.055, 0.32, 1));
        lights.crowd(THREE.MathUtils.clamp(1.15 - camera.position.length() * 0.032, 0.62, 1));
        loops.draw(s.hidden);
        markPicked(s);
        marks.home.visible = !!s.me;
        if (s.me) placeAt(s.me.lat, s.me.lon, 1.004, marks.home.position);
        glide(s);
        if (t - tickAt > 500) {
            tickAt = t;
            hooks.tick(date);
        }
        earth.update(0);
        earth.earth.rotation.y = 0;
        paint(s);
        let near = camera.position.length() - 1;
        for (let i = 0; i < live.length; i++) near = Math.min(near, camera.position.distanceTo(v.fromArray(lights.pos, i * 3)));
        pixels = canvas.height / (2 * Math.tan((camera.fov / 2) * RAD) * Math.max(near, 0.001));
    };
    raf = requestAnimationFrame(loop);
    // Rests while scrolled out of view; picks up again when it comes back: at live speed with the time
    // away made up, sped up without a jump
    const io = new IntersectionObserver(([e]) => {
        seenHere = e.isIntersecting;
        if (!seenHere || raf) return;
        redraw = true;
        if (wish.current.speed > 1) wish.current.last = performance.now();
        raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);

    return () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        intents.forEach((k) => el.parentElement?.removeEventListener(k, onIntent));
        for (const [k, f] of Object.entries(listens)) canvas.removeEventListener(k, f as EventListener);
        controls.dispose();
        close.dispose();
        earth.dispose();
        scene.traverse((o) => {
            const m = o as THREE.Mesh;
            m.geometry?.dispose();
            for (const mat of [m.material ?? []].flat()) {
                (mat as THREE.SpriteMaterial).map?.dispose();
                mat.dispose();
            }
        });
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
    };
}
