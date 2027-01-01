"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { trackEvent } from "@/lib/track";
import { NoWebGL } from "./no-webgl";
import { reportError } from "@/lib/report-error";
import { Board } from "./board";
import { isMuted, setMuted, sfxCrackle, sfxDock, sfxFound, sfxSignal, sfxSmash, sfxOver, sfxPlace, sfxPerfect, sfxSlice } from "./sound";
import { FullscreenButton } from "./fullscreen";
import { alignStars, fbm, glowTexture, loadTexture, normalMap, perlin, sharpen, skyTexture, spaceEnvironment, starPoints, rush, startSharpening, todayKey, warm } from "./space";
import { subscribeIss } from "@/lib/iss";
import { BASE, H, drop as dropModule, movingAt, newStack, roundTime, specialAt, type Special, type Stack } from "./stack-sim";
import { award, logPlay } from "./logbook";
import { makePause, PauseButton, PauseScreen, RUNNING, type Pause, type PauseControl } from "./pause";
import { makeQuality } from "./quality";
import { Odometer } from "@/components/ui/odometer";

// Stack the Station: build a space station above the Earth, one module at a
// time. Each module slides in over the last; tap, click or press Space to drop
// it. Whatever hangs over the edge is sliced off and tumbles away, so the
// station narrows; miss it entirely and the build is over. Land one almost
// exactly and it keeps its size ("Perfect"); five in a row and it grows back a
// little. Now and then a module is a special one (solar wings, a dome, a docking
// port: what each does for the next is in stack-sim.ts), a supply ship calls,
// or debris knocks the next one in faster. The best station is kept in this browser.

const BEST_KEY = "arcade-stack-best";
// (the rules, and the sizes, are in stack-sim.ts, shared with the server)

// The Earth: seen from high orbit, so its curve shows, and filling the view
// below and ahead. It sits along the camera's line of sight, 50° down.
const EARTH_R = 600;
const EARTH_AT = new THREE.Vector3(-Math.SQRT1_2 * Math.cos(0.87), -Math.sin(0.87), -Math.SQRT1_2 * Math.cos(0.87)).multiplyScalar(EARTH_R * 2);
// The sun, from over the right shoulder: it lights the station's near faces
// and top, and sets along the Earth's far left edge
const SUN = new THREE.Vector3(0.8, 0.5, 0.36).normalize();

// Today's station floats over wherever the real ISS is right now, in real
// daylight or darkness, under today's real aurora
/** Where a place is on the Earth's sphere (in the Earth's own frame). */
const placeOnEarth = (lat: number, lon: number) => {
    const phi = ((lon + 180) / 360) * Math.PI * 2;
    const theta = ((90 - lat) / 180) * Math.PI;
    return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
};
/** Where the Sun is overhead at a moment (the usual low-precision series: to a fraction of a degree). */
function subsolar(date: Date) {
    const n = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86_400_000;
    const R = Math.PI / 180;
    const L = 280.46 + 0.9856474 * n;
    const g = (357.528 + 0.9856003 * n) * R;
    const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R;
    const eps = (23.439 - 4e-7 * n) * R;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / R;
    const gmst = 280.46061837 + 360.98564736629 * n;
    return { lat: dec / R, lon: ((((ra - gmst) % 360) + 540) % 360) - 180 };
}
/** The Earth's turn that puts a place under the station (and the Sun, if given, where it really is). */
function earthTurn(lat: number, lon: number, sun: { lat: number; lon: number } | null) {
    const nL = placeOnEarth(lat, lon);
    const nW = EARTH_AT.clone().normalize().negate();
    let tL: THREE.Vector3;
    let tW: THREE.Vector3;
    const north = () => {
        const phi = ((lon + 180) / 360) * Math.PI * 2;
        const theta = ((90 - lat) / 180) * Math.PI;
        tL = new THREE.Vector3(Math.cos(phi) * Math.cos(theta), Math.sin(theta), -Math.sin(phi) * Math.cos(theta));
        tW = new THREE.Vector3(0, 1, 0).addScaledVector(nW, -nW.y).normalize();
    };
    if (sun) {
        const sL = placeOnEarth(sun.lat, sun.lon);
        tL = sL.addScaledVector(nL, -sL.dot(nL));
        tW = SUN.clone().addScaledVector(nW, -SUN.dot(nW));
        if (tL.lengthSq() < 1e-6 || tW.lengthSq() < 1e-6) north();
        else {
            tL.normalize();
            tW.normalize();
        }
    } else north();
    const local = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(tL!, nL), tL!, nL);
    const world = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(tW!, nW), tW!, nW);
    return new THREE.Quaternion().setFromRotationMatrix(world.multiply(local.transpose()));
}
// The aurora: an oval round each magnetic pole, wider and brighter as the
// planetary K index rises (quiet below 4, a storm from 5), on the night side
/** The K index, in words (NOAA's scale: G1 to G5 are storms). */
const kpWords = (kp: number) =>
    kp >= 9 ? "an extreme geomagnetic storm (G5)" : kp >= 8 ? "a severe geomagnetic storm (G4)" : kp >= 7 ? "a strong geomagnetic storm (G3)" : kp >= 6 ? "a moderate geomagnetic storm (G2)" : kp >= 5 ? "a minor geomagnetic storm (G1)" : kp >= 4 ? "unsettled" : "quiet";
const auroraFrag = /* glsl */ `
    uniform float uKp;
    uniform float uTime;
    uniform vec3 uMagN;
    uniform vec3 uMagS;
    uniform vec3 uSun;
    varying vec3 vP;
    varying vec3 vN;
    float band(vec3 pole, float colat, float width) {
        float a = acos(clamp(dot(vP, pole), -1.0, 1.0));
        return exp(-pow((a - colat) / width, 2.0));
    }
    void main() {
        float colat = radians(17.0 + 1.6 * uKp);
        float width = radians(2.2 + 0.5 * uKp);
        float b = band(uMagN, colat, width) + band(uMagS, colat, width);
        // curtains: a slow ripple along the oval
        float ripple = 0.55 + 0.45 * sin(uTime * 0.9 + vP.x * 23.0 + vP.z * 17.0) * sin(uTime * 0.37 + vP.y * 31.0);
        float night = smoothstep(0.15, -0.25, dot(normalize(vN), normalize(uSun)));
        float strength = clamp((uKp - 1.0) / 5.0, 0.1, 1.0);
        vec3 c = mix(vec3(0.15, 1.0, 0.45), vec3(0.75, 0.3, 0.9), smoothstep(0.6, 1.0, b) * 0.35);
        gl_FragColor = vec4(c * b * ripple * night * strength * 1.8, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;

// ---- the climb -------------------------------------------------------------
// Each module lifts the station higher: from the ISS's height to the Moon's,
// faster the taller it gets (the height is worked out between these marks,
// evenly in its logarithm). The Earth falls away below as it climbs, and the
// real Moon, a speck at first, grows until the station is beside it.
const MARKS = [
    { n: 0, km: 420, name: "ISS", say: "" },
    { n: 3, km: 540, name: "Hubble", say: "Hubble's height · 540 km" },
    { n: 8, km: 3000, name: "Van Allen belts", say: "Into the Van Allen belts" },
    { n: 16, km: 20200, name: "GPS", say: "The GPS satellites' height · 20,200 km" },
    { n: 24, km: 35786, name: "Geostationary", say: "Geostationary · 35,786 km, once round a day" },
    { n: 38, km: 192200, name: "Halfway", say: "Halfway to the Moon" },
    { n: 50, km: 384400, name: "The Moon", say: "At the Moon · 384,400 km" },
] as const;
const PAST_MOON = 53; // and past it, on and on
const EARTH_KM = 6371;
const MOON_KM = 1737;
/** How high the station is (km) at this many modules (fractional, as the climb eases). */
function altitude(n: number) {
    const k = Math.max(0, n);
    for (let i = 1; i < MARKS.length; i++) {
        const a = MARKS[i - 1];
        const b = MARKS[i];
        if (k <= b.n) return a.km * Math.pow(b.km / a.km, (k - a.n) / (b.n - a.n));
    }
    // past the Moon, on at the last stretch's rate
    const a = MARKS[MARKS.length - 2];
    const b = MARKS[MARKS.length - 1];
    return b.km * Math.pow(b.km / a.km, (k - b.n) / (b.n - a.n));
}
const km = (x: number) => `${Math.round(x).toLocaleString("en-US")} km`;

type Phase = "ready" | "playing" | "over";
// What a special module is, and what it does, in a few words
const SPECIALS: Record<Special, { name: string; does: string }> = {
    solar: { name: "Solar wings", does: "set them down and the next module slides slower" },
    dome: { name: "A dome", does: "set it down and the next Perfect is easier" },
    port: { name: "A docking port", does: "set it down and a supply ship calls" },
};
type Effect = "slow" | "easy" | "supply" | "debris" | null;
const EFFECTS: Record<NonNullable<Effect>, { text: string; look: string }> = {
    slow: { text: "Extra power · sliding slower", look: "border-amber-300/40 text-amber-200" },
    easy: { text: "A clear view · an easier Perfect", look: "border-sky-300/40 text-sky-200" },
    supply: { text: "Supply ship waiting · land a Perfect to dock it", look: "border-emerald-300/40 text-emerald-200" },
    debris: { text: "Debris · knocked in faster", look: "border-rose-300/40 text-rose-200" },
};
type Hud = { effect: Effect; drops: number[]; daily: boolean; score: number; best: number; phase: Phase; perfect: number; streak: number; newBest: boolean };

// ---- the station's skins, drawn once --------------------------------------

const TEX = 256; // one texture covers one unit of the station
function canvasTex(draw: (img: ImageData) => void) {
    const c = document.createElement("canvas");
    c.width = c.height = TEX;
    const g = c.getContext("2d")!;
    const img = g.createImageData(TEX, TEX);
    draw(img);
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

// White thermal blankets, quilted in squares: each square puffs up between
// its stitches, and a few are a little newer or older than the rest
function blanket() {
    const n = perlin(7);
    const h = new Float32Array(TEX * TEX);
    const Q = TEX / 2;
    const shade = [1, 0.96, 0.99, 0.94];
    const map = canvasTex((img) => {
        for (let y = 0; y < TEX; y++)
            for (let x = 0; x < TEX; x++) {
                const u = (x % Q) / Q;
                const v = (y % Q) / Q;
                const puff = Math.pow(Math.sin(Math.PI * u) * Math.sin(Math.PI * v), 0.35);
                const wrinkle = fbm(n, x / 32, y / 32, 0, 3, TEX / 32);
                const k = y * TEX + x;
                h[k] = puff * 0.8 + wrinkle * 0.35;
                const b = (0.8 + 0.2 * puff + wrinkle * 0.12) * shade[Math.floor(x / Q) + 2 * Math.floor(y / Q)];
                img.data[k * 4] = 236 * b;
                img.data[k * 4 + 1] = 233 * b;
                img.data[k * 4 + 2] = 225 * b;
                img.data[k * 4 + 3] = 255;
            }
    });
    return { map, normal: normalMap(h, TEX, 6) };
}
// Bare aluminium panels: bolted plates with recessed seams, each plate a
// slightly different grey, and faint brushing
function plates() {
    const n = perlin(19);
    const h = new Float32Array(TEX * TEX);
    const map = canvasTex((img) => {
        for (let y = 0; y < TEX; y++)
            for (let x = 0; x < TEX; x++) {
                const px = x % (TEX / 2);
                const py = y % (TEX / 4);
                const seam = px < 2 || py < 2;
                const rivet = (Math.hypot(px - 8, py - 8) < 2.2 || Math.hypot(px - (TEX / 2 - 8), py - 8) < 2.2) && !seam;
                const plate = Math.floor(x / (TEX / 2)) * 5 + Math.floor(y / (TEX / 4)) * 3;
                const brush = n(x / 64, y / 2, 0, TEX / 64) * 0.06;
                const k = y * TEX + x;
                h[k] = seam ? 0 : rivet ? 1 : 0.6 + brush;
                const b = seam ? 0.45 : (0.86 + (plate % 5) * 0.03 + brush) * (rivet ? 1.1 : 1);
                img.data[k * 4] = 196 * b;
                img.data[k * 4 + 1] = 200 * b;
                img.data[k * 4 + 2] = 206 * b;
                img.data[k * 4 + 3] = 255;
            }
    });
    return { map, normal: normalMap(h, TEX, 3) };
}
// Gold foil, crinkled
function foil() {
    const n = perlin(31);
    const h = new Float32Array(TEX * TEX);
    for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) h[y * TEX + x] = 1 - Math.abs(fbm(n, x / 40, y / 40, 0, 4, TEX / 40));
    return normalMap(h, TEX, 5);
}
// A solar array: dark blue cells in a silver grid, a little lighter at the
// middle of each cell
function cells() {
    return canvasTex((img) => {
        const C = TEX / 8;
        for (let y = 0; y < TEX; y++)
            for (let x = 0; x < TEX; x++) {
                const cx = x % C;
                const cy = y % C;
                const gap = cx < 2 || cy < 2;
                const k = (y * TEX + x) * 4;
                const glow = 1 - Math.hypot(cx - C / 2, cy - C / 2) / C;
                img.data[k] = gap ? 170 : 18 + glow * 14;
                img.data[k + 1] = gap ? 172 : 30 + glow * 18;
                img.data[k + 2] = gap ? 178 : 70 + glow * 30;
                img.data[k + 3] = 255;
            }
    });
}

// A box whose texture keeps its size on every face, however it's cut
function sizedBox(w: number, h: number, d: number) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    // faces, in order: +x, -x, +y, -y, +z, -z; four corners each
    const size = [
        [d, h],
        [d, h],
        [w, d],
        [w, d],
        [w, h],
        [w, h],
    ];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, uv.getX(f * 4 + i) * size[f][0], uv.getY(f * 4 + i) * size[f][1]);
    return g;
}

// ---- the Earth -------------------------------------------------------------

// Day and night in one: the Blue Marble lit by the sun, the city lights where
// it's dark, clouds (drifting a little faster than the ground) and their
// shadows, the sun's glint off the oceans, and the blue haze of the air
// thickening toward the edge
const earthVert = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vW;
    void main() {
        vUv = uv;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
    }`;
const earthFrag = /* glsl */ `
    uniform sampler2D uDay;
    uniform sampler2D uNight;
    uniform sampler2D uWater;
    uniform sampler2D uClouds;
    uniform vec3 uSun;
    uniform float uCloudShift;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vW;
    void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        vec3 L = normalize(uSun);
        float ndl = dot(N, L);
        float day = smoothstep(-0.08, 0.2, ndl);
        vec2 cuv = vUv + vec2(uCloudShift, 0.0);
        // (thin cloud thinned further: the map is a busy day's)
        float cloud = pow(texture2D(uClouds, cuv).r, 1.6) * 0.9;
        float shadow = pow(texture2D(uClouds, cuv + vec2(0.0012, 0.0006)).r, 1.6) * 0.9;
        float water = texture2D(uWater, vUv).r;
        vec3 ground = texture2D(uDay, vUv).rgb;
        vec3 col = ground * max(ndl, 0.0) * 2.1 * (1.0 - shadow * 0.5);
        // the sun on the sea: a tight glint and a broad sheen
        vec3 Hv = normalize(L + V);
        float nh = max(dot(N, Hv), 0.0);
        col += water * (pow(nh, 180.0) * 2.2 + pow(nh, 14.0) * 0.08) * vec3(1.0, 0.92, 0.8) * day * (1.0 - cloud);
        // clouds, going warm at the line between day and night
        vec3 sunTint = mix(vec3(1.0, 0.55, 0.3), vec3(1.0), smoothstep(0.0, 0.35, ndl));
        col = mix(col, sunTint * max(ndl + 0.05, 0.0) * 2.0, cloud * 0.92);
        // the cities, where the sun has set
        vec3 lights = texture2D(uNight, vUv).rgb;
        col += lights * lights * vec3(1.0, 0.78, 0.5) * 3.2 * (1.0 - day) * (1.0 - cloud * 0.85);
        // the air: a blue haze, thickest toward the edge
        float edge = pow(1.0 - max(dot(N, V), 0.0), 2.5);
        col = mix(col, vec3(0.32, 0.58, 1.0) * 1.3 * day, clamp(edge * 0.75 + 0.06, 0.0, 1.0) * smoothstep(-0.2, 0.3, ndl));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;
// The glow of the air round the Earth's edge, against space: the density of
// air along each line of sight (it thins with height), lit blue by day and
// orange along the line where the sun is setting
const airFrag = /* glsl */ `
    uniform vec3 uCenter;
    uniform float uR;
    uniform float uH;
    uniform vec3 uSun;
    varying vec3 vW;
    void main() {
        vec3 rd = normalize(vW - cameraPosition);
        vec3 oc = uCenter - cameraPosition;
        vec3 p = cameraPosition + rd * max(dot(oc, rd), 0.0);
        float h = max(length(p - uCenter) - uR, 0.0);
        float dens = exp(-h / uH);
        float s = dot(normalize(p - uCenter), normalize(uSun));
        vec3 c = mix(vec3(1.0, 0.45, 0.2), vec3(0.3, 0.6, 1.0), smoothstep(-0.05, 0.3, s));
        gl_FragColor = vec4(c * dens * smoothstep(-0.3, 0.15, s) * 1.6, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;

export default function StackStation({ onExit }: { onExit: () => void }) {
    const mount = useRef<HTMLDivElement>(null);
    const [hud, setHud] = useState<Hud>({ effect: null, drops: [], daily: false, score: 0, best: 0, phase: "ready", perfect: 0, streak: 0, newBest: false });
    const [muted, setMutedState] = useState(isMuted);
    const [loaded, setLoaded] = useState(false);
    const [noGl, setNoGl] = useState(false);
    const drop = useRef<() => void>(() => {});
    const start = useRef<(daily?: boolean) => void>(() => {});
    const [paused, setPaused] = useState<Pause>(RUNNING);
    const pauser = useRef<PauseControl | null>(null);
    // today's space: the space weather, and the people up there now
    // the climb's captions, as each mark is passed
    const [note, setNote] = useState<{ text: string; at: number } | null>(null);
    // the radiation belts' glow, and a meteor shower below, when they happen
    const [belts, setBelts] = useState(0);
    const [shower, setShower] = useState(0);
    const [space, setSpace] = useState<{ kp: number | null; people: number | null } | null>(null);
    // where the real ISS is, under today's station
    const [over, setOver] = useState<{ lat: number; lon: number; shadow: boolean } | null>(null);

    useEffect(() => {
        const el = mount.current;
        if (!el) return;
        let best = 0;
        try {
            best = Number(localStorage.getItem(BEST_KEY)) || 0;
        } catch {
            /* ignore */
        }

        // ---- the scene -------------------------------------------------------
        // (no 3D graphics in this browser: say so, rather than crash)
        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        } catch (e) {
            reportError("stack", "no-webgl", e);
            setNoGl(true);
            return;
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x000000);
        renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; // (asking stops the page till they're built)
        rush(renderer, true);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        el.appendChild(renderer.domElement);
        renderer.domElement.style.display = "block";
        renderer.domElement.classList.add("game-canvas");
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 5000);
        let ready = false;
        const manager = new THREE.LoadingManager(() => {
            ready = true;
            setLoaded(true);
            startSharpening(manager, renderer);
        });
        // (a stalled download mustn't leave it on the loading screen: after a
        // while it opens anyway, and anything late appears when it arrives;
        // and it's reported, with what was still loading)
        const waiting = new Set<string>();
        const itemStart = manager.itemStart.bind(manager);
        const itemEnd = manager.itemEnd.bind(manager);
        manager.itemStart = (url) => {
            waiting.add(url.split("/").pop() ?? url);
            itemStart(url);
        };
        manager.itemEnd = (url) => {
            waiting.delete(url.split("/").pop() ?? url);
            itemEnd(url);
        };
        const giveUp = window.setTimeout(() => {
            if (!ready) reportError("stack", "stuck-loading", `still loading: ${[...waiting].join(", ") || "?"}`);
            setLoaded(true);
            startSharpening(manager, renderer);
        }, 12_000);
        const loader = new THREE.TextureLoader(manager);

        // The sky: the real one, with the Milky Way arching up behind the station
        const sky = skyTexture(renderer, loader);
        scene.background = sky;
        scene.backgroundIntensity = 0.55;
        scene.backgroundRotation.set(-2.966, -0.592, 1.616);
        const stars = starPoints(4000, manager);
        alignStars(stars, scene.backgroundRotation);
        const starMat = stars.material as THREE.ShaderMaterial;
        starMat.uniforms.uScale.value = renderer.getPixelRatio();
        starMat.uniforms.uBright.value = 0.8;
        scene.add(stars);
        const quality = makeQuality(renderer, (ratio) => (starMat.uniforms.uScale.value = ratio));

        // Light: the sun, hard and white, with shadows; the Earth's blue glow
        // from below; and almost nothing else, as in space
        const ambient = new THREE.AmbientLight(0x8090b0, 0.12);
        scene.add(ambient);
        // (where the sunlight comes from: fixed, or on today's station the real Sun)
        const sunDir = SUN.clone();
        const sun = new THREE.DirectionalLight(0xfff6ea, 3.2);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.bias = -0.0004;
        sun.shadow.normalBias = 0.02;
        sun.shadow.camera.near = 1;
        scene.add(sun, sun.target);
        const earthShine = new THREE.DirectionalLight(0x6f9fe0, 0.55);
        earthShine.position.copy(EARTH_AT).normalize();
        scene.add(earthShine);
        // Reflections for the metal: black space above, the blue Earth below
        // and ahead, and the sun
        const env = spaceEnvironment(renderer, SUN, { dir: EARTH_AT, colour: new THREE.Color(0.3, 0.45, 0.7), cos: 0.88 });
        scene.environment = env.texture;

        // The Earth, turning slowly, with its air. On a desktop that can take
        // it, the day side sharpens to 8K and the city lights to 4K once
        // they've loaded, and the clouds to 8K, kept as one channel (the
        // shader reads only their red), so they take no more memory than now
        const earthMat = new THREE.ShaderMaterial({
            uniforms: {
                uDay: { value: loadTexture(renderer, loader, "earth-day.webp") },
                uNight: { value: loadTexture(renderer, loader, "earth-night.jpg") },
                uWater: { value: loadTexture(renderer, loader, "earth-water.jpg", false) },
                uClouds: { value: loadTexture(renderer, loader, "earth-clouds.jpg", false) },
                uSun: { value: sunDir },
                uCloudShift: { value: 0 },
            },
            vertexShader: earthVert,
            fragmentShader: earthFrag,
        });
        sharpen(renderer, manager, earthMat.uniforms.uDay, "earth-day-8k.webp");
        sharpen(renderer, manager, earthMat.uniforms.uNight, "earth-night-4k.jpg");
        sharpen(renderer, manager, earthMat.uniforms.uClouds, "earth-clouds-8k.webp", true);
        const earth = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 160, 120), earthMat);
        // turned so that Kolkata faces the station, with north toward the horizon;
        // on today's station, turned to wherever the real ISS is, with the real Sun
        earth.quaternion.copy(earthTurn(22.57, 88.36, null));
        scene.add(earth);
        let live = false;
        const liveTurn = new THREE.Quaternion();
        let liveSnap = true;
        let haveFix = false;
        const sunLocal = new THREE.Vector3(); // the Sun's overhead point, on the Earth's own sphere
        const upW = EARTH_AT.clone().normalize().negate();
        let stopIss: (() => void) | null = null;
        const followIss = (on: boolean) => {
            stopIss?.();
            stopIss = null;
            live = on;
            if (!on) {
                earth.quaternion.copy(earthTurn(22.57, 88.36, null));
                sunDir.copy(SUN);
                sun.intensity = 3.2;
                ambient.intensity = 0.12;
                setOver(null);
                aurora.visible = false;
                return;
            }
            liveSnap = true;
            haveFix = false;
            aurora.visible = true;
            stopIss = subscribeIss(5000, (fix) => {
                const ss = subsolar(new Date());
                liveTurn.copy(earthTurn(fix.latitude, fix.longitude, ss));
                sunLocal.copy(placeOnEarth(ss.lat, ss.lon));
                haveFix = true;
                // is the real ISS in Earth's shadow? (the Sun more than ~20 degrees below its horizon)
                const shadow = placeOnEarth(fix.latitude, fix.longitude).dot(sunLocal) < -0.34;
                setOver({ lat: fix.latitude, lon: fix.longitude, shadow });
                // (for checking: where the Earth has been turned to)
                el.dataset.iss = `${fix.latitude.toFixed(1)},${fix.longitude.toFixed(1)}`;
            });
        };
        // the aurora, riding on the Earth (so its poles turn with it)
        const auroraMat = new THREE.ShaderMaterial({
            uniforms: {
                uKp: { value: 2 },
                uTime: { value: 0 },
                uMagN: { value: placeOnEarth(80.7, -72.7) },
                uMagS: { value: placeOnEarth(-80.7, 107.3) },
                uSun: { value: sunDir },
            },
            vertexShader: "varying vec3 vP; varying vec3 vN; void main(){ vP = normalize(position); vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: auroraFrag,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        const aurora = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.004, 128, 64), auroraMat);
        aurora.visible = false;
        earth.add(aurora);
        fetch("/api/space-today")
            .then((r) => r.json())
            .then((d: { kp?: number | null; people?: number | null }) => {
                const kp = typeof d?.kp === "number" ? d.kp : null;
                if (kp !== null) auroraMat.uniforms.uKp.value = kp;
                setSpace({ kp, people: typeof d?.people === "number" ? d.people : null });
            })
            .catch(() => setSpace({ kp: null, people: null }));
        const airMat = new THREE.ShaderMaterial({
            uniforms: { uCenter: { value: new THREE.Vector3() }, uR: { value: EARTH_R }, uH: { value: EARTH_R * 0.012 }, uSun: { value: sunDir } },
            vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
            fragmentShader: airFrag,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        const air = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.06, 160, 120), airMat);
        scene.add(air);
        // The Moon, off to the upper right: at its real size for the height
        // (from the ISS a speck a quarter of a degree across), lit by the sun.
        // (Its picture loads in the background, not holding up the game.)
        const moon = new THREE.Mesh(
            new THREE.SphereGeometry(1, 64, 48),
            new THREE.MeshStandardMaterial({ map: loadTexture(renderer, new THREE.TextureLoader(), "planet-moon.webp"), roughness: 1, metalness: 0, envMapIntensity: 0 }),
        );
        moon.rotation.y = -1.2;
        scene.add(moon);
        // where on the screen the Earth goes as it shrinks (lower left, beside
        // the station) and where the Moon is (upper right), as directions from the camera
        const fwd = new THREE.Vector3();
        const camRight = new THREE.Vector3();
        const camUp = new THREE.Vector3();
        const onScreen = (x: number, y: number, out: THREE.Vector3) => {
            const ty = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            return out.copy(fwd).addScaledVector(camRight, x * ty * camera.aspect).addScaledVector(camUp, y * ty).normalize();
        };
        const earthDir = new THREE.Vector3();
        const earthAway = new THREE.Vector3();
        const moonDir = new THREE.Vector3();
        const EARTH_NEAR = EARTH_AT.clone().normalize();
        let climb = 0; // the modules, eased: the height follows it

        // ---- the station -----------------------------------------------------
        const station = new THREE.Group();
        scene.add(station);
        const white = blanket();
        const grey = plates();
        const foilNormal = foil();
        const cellMap = cells();
        const skins = {
            blanket: new THREE.MeshStandardMaterial({ map: white.map, normalMap: white.normal, roughness: 0.85, metalness: 0, envMapIntensity: 0.6 }),
            plates: new THREE.MeshStandardMaterial({ map: grey.map, normalMap: grey.normal, roughness: 0.5, metalness: 0.3, envMapIntensity: 1.5 }),
            foil: new THREE.MeshStandardMaterial({ color: 0xd9a441, normalMap: foilNormal, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.34, metalness: 0.8, envMapIntensity: 2 }),
        };
        const metal = new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.35, metalness: 0.8, envMapIntensity: 2 });
        const rail = new THREE.MeshStandardMaterial({ color: 0xd4a53a, roughness: 0.5, metalness: 0.3 });
        const box = new THREE.MeshStandardMaterial({ color: 0xe4e2dc, roughness: 0.7, metalness: 0.1 });
        const array = new THREE.MeshStandardMaterial({ map: cellMap, roughness: 0.22, metalness: 0.4 });
        const backing = new THREE.MeshStandardMaterial({ color: 0xa8854c, roughness: 0.6, metalness: 0.3 });
        // the special modules' own: a lit band in each one's colour, and glass
        const bands: Record<Special, THREE.MeshBasicMaterial> = {
            solar: new THREE.MeshBasicMaterial({ color: 0xffb938 }),
            dome: new THREE.MeshBasicMaterial({ color: 0x6fd0ff }),
            port: new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
        };
        const glass = new THREE.MeshPhysicalMaterial({ color: 0xffe2b0, emissive: 0xffb968, emissiveIntensity: 0.9, roughness: 0.08, metalness: 0, clearcoat: 1, envMapIntensity: 2 });
        const sharedMats: THREE.Material[] = [...Object.values(skins), metal, rail, box, array, backing, ...Object.values(bands), glass];

        // A module, merged into a few meshes: its skin (blankets, bare plates
        // or gold foil), metal rings at its ends, handrails and boxes on its
        // sides, and on every fifth, a pair of solar wings on a mast
        type Layer = { group: THREE.Group; w: number; d: number; x: number; z: number; y: number; fitted?: boolean };
        const skinOf = (n: number) => (n % 7 === 3 ? skins.foil : n % 2 ? skins.plates : skins.blanket);
        const makeModule = (w: number, d: number, n: number, special: Special | null = specialAt(sim, n)) => {
            const g = new THREE.Group();
            const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
            const put = (mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
                geo.translate(x, y, z);
                if (!parts.has(mat)) parts.set(mat, []);
                parts.get(mat)!.push(geo);
            };
            put(skinOf(n), sizedBox(w, H * 0.86, d), 0, 0, 0);
            // the rings: a frame round each end, the skin showing inside it
            const rh = H * 0.07;
            [-1, 1].forEach((s) => {
                const y = s * H * 0.465;
                [-1, 1].forEach((e) => {
                    put(metal, sizedBox(w + 0.04, rh, 0.08), 0, y, e * (d / 2 - 0.02));
                    put(metal, sizedBox(0.08, rh, d + 0.04), e * (w / 2 - 0.02), y, 0);
                });
            });
            // the fittings: the same for the same module, different round the station
            let seed = n * 7919 + 17;
            const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
            const sides: [number, number, boolean][] = [
                [0, d / 2, true],
                [0, -d / 2, true],
                [w / 2, 0, false],
                [-w / 2, 0, false],
            ];
            for (const [sx, sz, alongX] of sides) {
                const len = alongX ? w : d;
                if (len < 0.7) continue;
                const out = (sx || sz) > 0 ? 1 : -1;
                if (rand() < 0.7) {
                    // a handrail on two standoffs
                    const rl = len * (0.3 + rand() * 0.3);
                    const at = (rand() - 0.5) * (len - rl - 0.2);
                    const yy = (rand() - 0.5) * H * 0.4;
                    const off = 0.07;
                    if (alongX) {
                        put(rail, new THREE.BoxGeometry(rl, 0.025, 0.025), at, yy, sz + out * off);
                        [-1, 1].forEach((e) => put(rail, new THREE.BoxGeometry(0.02, 0.02, off), at + (e * rl) / 2.2, yy, sz + (out * off) / 2));
                    } else {
                        put(rail, new THREE.BoxGeometry(0.025, 0.025, rl), sx + out * off, yy, at);
                        [-1, 1].forEach((e) => put(rail, new THREE.BoxGeometry(off, 0.02, 0.02), sx + (out * off) / 2, yy, at + (e * rl) / 2.2));
                    }
                }
                if (rand() < 0.55) {
                    // a box of equipment bolted on
                    const bw = 0.18 + rand() * 0.2;
                    const bh = 0.12 + rand() * 0.1;
                    const at = (rand() - 0.5) * (len - bw - 0.2);
                    if (alongX) put(box, sizedBox(bw, bh, 0.07), at, (rand() - 0.5) * 0.08, sz + out * 0.035);
                    else put(box, sizedBox(0.07, bh, bw), sx + out * 0.035, (rand() - 0.5) * 0.08, at);
                }
            }
            if (special) {
                // its band of light, all the way round
                const band = bands[special];
                [-1, 1].forEach((e) => {
                    put(band, new THREE.BoxGeometry(w + 0.06, 0.05, 0.02), 0, H * 0.3, e * (d / 2 + 0.02));
                    put(band, new THREE.BoxGeometry(0.02, 0.05, d + 0.06), e * (w / 2 + 0.02), H * 0.3, 0);
                });
                if (special === "solar") {
                    // a tall pair of wings, front and back
                    [-1, 1].forEach((side) => {
                        const root = side * (d / 2);
                        put(metal, new THREE.BoxGeometry(0.06, 0.06, 1), 0, 0, root + side * 0.5);
                        const wing = new THREE.PlaneGeometry(1.5, 3.4);
                        wing.rotateX(-Math.PI / 2);
                        const uv = wing.getAttribute("uv") as THREE.BufferAttribute;
                        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 3.4);
                        put(array, wing, 0, 0.012, root + side * 2.7);
                        const back = new THREE.PlaneGeometry(1.5, 3.4);
                        back.rotateX(Math.PI / 2);
                        put(backing, back, 0, -0.012, root + side * 2.7);
                        [-0.77, 0.77].forEach((x) => put(band, new THREE.BoxGeometry(0.03, 0.03, 3.44), x, 0, root + side * 2.7));
                    });
                } else if (special === "dome") {
                    // the dome, on the two sides that face the camera
                    const r = Math.min(H * 0.46, w * 0.3, d * 0.3);
                    put(glass, new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), 0, -0.02, d / 2 + 0.01);
                    put(metal, new THREE.TorusGeometry(r * 1.05, 0.03, 8, 28), 0, -0.02, d / 2 + 0.02);
                    put(glass, new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2), w / 2 + 0.01, -0.02, 0);
                    put(metal, new THREE.TorusGeometry(r * 1.05, 0.03, 8, 28).rotateY(Math.PI / 2), w / 2 + 0.02, -0.02, 0);
                } else {
                    // the port: a collar out to the front, its rim lit
                    const r = Math.min(H * 0.4, w * 0.3);
                    put(metal, new THREE.CylinderGeometry(r, r * 1.15, 0.22, 28).rotateX(Math.PI / 2), 0, 0, d / 2 + 0.11);
                    put(band, new THREE.TorusGeometry(r, 0.035, 8, 32), 0, 0, d / 2 + 0.23);
                }
            }
            if (n > 0 && n % 5 === 0 && special !== "solar") {
                [-1, 1].forEach((side) => {
                    const root = side * (w / 2);
                    put(metal, new THREE.BoxGeometry(1.1, 0.06, 0.06), root + side * 0.55, 0, 0);
                    // the wing: cells on top, the tan backing below, and a frame
                    const wing = new THREE.PlaneGeometry(2.6, 1.1);
                    wing.rotateX(-Math.PI / 2);
                    const uv = wing.getAttribute("uv") as THREE.BufferAttribute;
                    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.6, uv.getY(i) * 1.1);
                    put(array, wing, root + side * 2.4, 0.012, 0);
                    const back = new THREE.PlaneGeometry(2.6, 1.1);
                    back.rotateX(Math.PI / 2);
                    put(backing, back, root + side * 2.4, -0.012, 0);
                    put(metal, new THREE.BoxGeometry(2.66, 0.03, 0.04), root + side * 2.4, 0, 0.57);
                    put(metal, new THREE.BoxGeometry(2.66, 0.03, 0.04), root + side * 2.4, 0, -0.57);
                });
            }
            for (const [mat, geos] of parts) {
                const merged = mergeGeometries(geos);
                geos.forEach((x) => x.dispose());
                const mesh = new THREE.Mesh(merged, mat);
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                g.add(mesh);
            }
            return g;
        };
        const disposeGroup = (g: THREE.Object3D) => g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());

        // Fitting out: once a module is a few below the top (out of the way of
        // the drops), the crew fits it out, and its fittings grow into place:
        // lit windows on some, white radiators on others, an antenna dish now
        // and then, and blinking lights at the tips of each pair of solar wings.
        // So a tall build looks like a station, not a stack.
        const FIT_BELOW = 3;
        const radiator = new THREE.MeshStandardMaterial({ color: 0xf1f0ea, roughness: 0.55, metalness: 0.05 });
        const lit = new THREE.MeshBasicMaterial({ color: 0xffd49a });
        const dish = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide });
        const navGlow = glowTexture();
        const navRed = new THREE.SpriteMaterial({ map: navGlow, color: 0xff3b3b, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
        const navGreen = new THREE.SpriteMaterial({ map: navGlow, color: 0x3bff7a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
        sharedMats.push(radiator, lit, dish, navRed, navGreen);
        const dishGeo = (() => {
            const pts: THREE.Vector2[] = [];
            for (let i = 0; i <= 12; i++) {
                const r = (i / 12) * 0.34;
                pts.push(new THREE.Vector2(r, r * r * 1.4));
            }
            return new THREE.LatheGeometry(pts, 32);
        })();
        const fitOut = (l: Layer, n: number) => {
            const { w, d } = l;
            const g = new THREE.Group();
            const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
            const put = (mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
                geo.translate(x, y, z);
                if (!parts.has(mat)) parts.set(mat, []);
                parts.get(mat)!.push(geo);
            };
            // windows: a row of small lit squares on the faces toward the camera
            if (n % 3 === 1) {
                const across = (len: number) => Math.max(1, Math.min(4, Math.floor(len / 0.7)));
                for (let i = 0, k = across(w); i < k; i++) put(lit, new THREE.PlaneGeometry(0.16, 0.1), (i - (k - 1) / 2) * (w / k), 0.05, d / 2 + 0.006);
                for (let i = 0, k = across(d); i < k; i++) {
                    const pane = new THREE.PlaneGeometry(0.16, 0.1);
                    pane.rotateY(Math.PI / 2);
                    put(lit, pane, w / 2 + 0.006, 0.05, (i - (k - 1) / 2) * (d / k));
                }
            }
            // radiators: a white panel out from each side, edge-on to the sun
            if (n % 5 === 2 && d > 0.8) {
                [-1, 1].forEach((side) => {
                    put(metal, new THREE.BoxGeometry(0.05, 0.05, 0.5), 0, 0, side * (d / 2 + 0.25));
                    put(radiator, sizedBox(1.5, 0.03, 0.9), 0, 0, side * (d / 2 + 0.95));
                    put(metal, new THREE.BoxGeometry(1.54, 0.04, 0.03), 0, 0, side * (d / 2 + 1.4));
                    // its ribs
                    for (let r = -2; r <= 2; r++) put(metal, new THREE.BoxGeometry(0.02, 0.045, 0.88), r * 0.3, 0, side * (d / 2 + 0.95));
                });
            }
            // an antenna dish on a boom, looking out
            if (n % 6 === 3 && w > 0.8) {
                put(metal, new THREE.BoxGeometry(0.6, 0.04, 0.04), w / 2 + 0.3, 0, -d / 4);
                const bowl = dishGeo.clone();
                bowl.rotateZ(-Math.PI / 2);
                put(dish, bowl, w / 2 + 0.62, 0, -d / 4);
            }
            for (const [mat, geos] of parts) {
                const merged = mergeGeometries(geos);
                geos.forEach((x) => x.dispose());
                const mesh = new THREE.Mesh(merged, mat);
                mesh.castShadow = mat !== lit;
                mesh.receiveShadow = true;
                g.add(mesh);
            }
            // the lights at the wing tips: red to port, green to starboard
            if (n > 0 && n % 5 === 0 && specialAt(sim, n) !== "solar") {
                [-1, 1].forEach((side) => {
                    const tip = new THREE.Sprite(side < 0 ? navRed : navGreen);
                    tip.scale.setScalar(0.45);
                    tip.position.set(side * (w / 2 + 3.72), 0, 0);
                    g.add(tip);
                });
            }
            if (!g.children.length) return;
            g.scale.setScalar(0.001);
            l.group.add(g);
            growing.push({ g, t: 0 });
        };
        let growing: { g: THREE.Group; t: number }[] = [];
        // the next module down to fit out, as the build rises (and all the rest at the end)
        const fitUpTo = (top: number) => {
            for (let i = 1; i < layers.length && i <= top; i++) {
                const l = layers[i];
                if (l.fitted) continue;
                l.fitted = true;
                fitOut(l, i);
            }
        };

        // ---- the build -------------------------------------------------------
        let phase: Phase = "ready";
        // the meshes of the station as built, and the one sliding in; the
        // build itself, and its rules, are the sim's
        let layers: Layer[] = [];
        let moving: { group: THREE.Group; since: number } | null = null;
        let sim: Stack = newStack();
        let drops: number[] = [];
        let streak = 0;
        let perfectAt = 0;
        let newBest = false;
        type Piece = { mesh: THREE.Group; v: THREE.Vector3; spin: THREE.Vector3; life: number };
        let falling: Piece[] = [];
        const camTarget = new THREE.Vector3(0, 0, 0);
        let camDist = 16;
        let turn = 0;

        const clear = () => {
            station.children.slice().forEach((c) => {
                station.remove(c);
                disposeGroup(c);
            });
            falling = [];
            growing = [];
            visitors.children.slice().forEach((c) => {
                visitors.remove(c);
                disposeGroup(c);
            });
            flying = [];
            supply = null;
            layers = [];
            moving = null;
        };
        const addLayer = (l: Layer, n: number) => {
            l.group = makeModule(l.w, l.d, n);
            l.group.position.set(l.x, l.y, l.z);
            station.add(l.group);
            return l;
        };
        // Today's station: which side each module comes in from, and how fast
        // it slides, seeded by the date (in the sim), so everyone builds the same one
        let daily = false;
        // (the game's clock: it stops while the game is paused)
        let stoppedAt = 0;
        let stoppedFor = 0;
        const clock = () => ((stoppedAt || performance.now()) - stoppedFor) / 1000;
        const pause = makePause({
            playing: () => phase === "playing",
            onChange: setPaused,
            onStop: () => {
                stoppedAt = performance.now();
                // the module goes back to where it came in: no lining it up at leisure
                if (moving) {
                    const at = movingAt(sim, 0);
                    moving.group.position.set(at.x, at.y, at.z);
                }
            },
            onGo: () => {
                stoppedFor += performance.now() - stoppedAt;
                stoppedAt = 0;
                if (moving) moving.since = clock();
            },
        });
        pauser.current = pause;
        const effectNow = (): Effect => {
            const n = sim.next;
            return n.supply ? "supply" : n.debris ? "debris" : n.slow ? "slow" : n.easy ? "easy" : null;
        };
        const spawnMoving = () => {
            const at = movingAt(sim, 0);
            const group = makeModule(at.w, at.d, sim.layers.length);
            group.position.set(at.x, at.y, at.z);
            station.add(group);
            moving = { group, since: clock() };
            if (sim.next.special) {
                sfxSignal();
                setNote({ text: `${SPECIALS[sim.next.special].name} · ${SPECIALS[sim.next.special].does}`, at: Date.now() });
            }
            if (sim.next.debris) knock(at.x, at.y, at.z);
        };
        // debris: a handful of scraps through where the module came in, and off
        const knock = (x: number, y: number, z: number) => {
            sfxSmash();
            shake = still ? 0 : 0.35;
            for (let i = 0; i < 9; i++) {
                const g = new THREE.Group();
                const s = 0.08 + Math.random() * 0.2;
                g.add(new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.4, s * (0.6 + Math.random())), i % 3 ? metal : backing));
                g.position.set(x + (Math.random() - 0.5) * 1.6, y + 0.4 + Math.random() * 1.2, z + (Math.random() - 0.5) * 1.6);
                station.add(g);
                falling.push({ mesh: g, v: new THREE.Vector3((Math.random() - 0.2) * 7, 1.5 + Math.random() * 3, (Math.random() - 0.2) * 7), spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, 0), life: 2.4 });
            }
        };
        let shake = 0;
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const score = () => Math.max(0, sim.layers.length - 1);
        const pushHud = () => setHud({ effect: phase === "playing" ? effectNow() : null, drops: phase === "over" ? drops.slice() : [], daily, score: score(), best, phase, perfect: perfectAt, streak, newBest });

        const begin = (asDaily = daily) => {
            if (asDaily !== live) followIss(asDaily);
            daily = asDaily;
            sim = newStack(daily ? todayKey() : null);
            drops = [];
            pause.clear();
            stoppedAt = stoppedFor = 0;
            clear();
            phase = "playing";
            streak = 0;
            newBest = false;
            climb = 0;
            setNote(null);
            showerAt = clock() + 12 + Math.random() * 25;
            showered = Math.random() < 0.4;
            // the hub
            layers.push(addLayer({ group: null as unknown as THREE.Group, w: BASE, d: BASE, x: 0, z: 0, y: 0 }, 0));
            spawnMoving();
            pushHud();
        };
        // a sliced-off piece, or the whole module when it misses, tumbling off
        const tumble = (w: number, d: number, x: number, y: number, z: number, n: number, push: THREE.Vector3, special: Special | null = null) => {
            const g = makeModule(w, d, n, special);
            g.position.set(x, y, z);
            station.add(g);
            falling.push({ mesh: g, v: push.clone().add(new THREE.Vector3(0, 0.6, 0)), spin: new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3), life: 4 });
        };
        const place = () => {
            if (phase !== "playing") {
                begin();
                return;
            }
            if (!moving || pause.held()) return;
            // when, to the millisecond (the same rounding the server replays with)
            const t = roundTime(clock() - moving.since);
            drops.push(t);
            station.remove(moving.group);
            disposeGroup(moving.group);
            moving = null;
            const n = sim.layers.length;
            const r = dropModule(sim, t);
            const push = (axis: "x" | "z", sign: number, k: number) => new THREE.Vector3(axis === "x" ? sign * k : 0, 0, axis === "z" ? sign * k : 0);
            if (r.kind === "miss") {
                // missed it entirely: the module falls, and that's the build
                tumble(r.at.w, r.at.d, r.at.x, r.at.y, r.at.z, n, push(r.axis, r.sign, 2), specialAt(sim, n));
                end();
                return;
            }
            if (r.kind === "perfect") {
                streak = r.streak;
                perfectAt = Date.now();
                sfxPerfect(streak);
                if (streak >= 5) award("steady");
            } else {
                streak = 0;
                tumble(r.cut.w, r.cut.d, r.cut.x, r.cut.y, r.cut.z, n, push(r.axis, r.sign, 1.5));
                sfxSlice();
                sfxPlace(0);
            }
            layers.push(addLayer({ group: null as unknown as THREE.Group, ...r.placed }, n));
            fitUpTo(layers.length - 1 - FIT_BELOW);
            // the supply ship, if one was waiting: in to dock, or off again
            if (supply) {
                const docked = r.kind === "perfect" && r.docked;
                if (docked) {
                    award("supplied");
                    sfxFound();
                    setNote({ text: "Supply ship docked · the station grows", at: Date.now() });
                }
                settleSupply(docked ? layers[layers.length - 1] : null);
            }
            if (sim.next.supply) callSupply();
            if (score() >= 10) award("ten");
            if (score() >= 24) award("geo");
            if (score() >= 50) award("moon");
            // a mark on the climb, passed
            const mark = MARKS.find((m) => m.n === score() && m.say);
            if (mark) setNote({ text: mark.say, at: Date.now() });
            else if (score() === PAST_MOON) setNote({ text: "Past the Moon · on and on", at: Date.now() });
            visit(score());
            spawnMoving();
            pushHud();
        };
        drop.current = place;
        start.current = (d?: boolean) => begin(d);
        const end = () => {
            phase = "over";
            pause.clear();
            if (supply) settleSupply(null);
            logPlay("stack");
            // the station finished: the last few fitted out too
            fitUpTo(layers.length - 1);
            const s = score();
            trackEvent("stack_station_over", { modules: s });
            if (s > best) {
                best = s;
                newBest = true;
                try {
                    localStorage.setItem(BEST_KEY, String(s));
                } catch {
                    /* ignore */
                }
            }
            sfxOver();
            pushHud();
        };

        // ---- visitors, on the way up -------------------------------------------
        // Each at its height: a Crew Dragon docking early on, Hubble drifting
        // past, GPS satellites crossing, the ring of geostationary comsats to
        // rise through, and Orion alongside at the Moon; and now and then, early
        // on, a meteor shower below. They pass behind or beside the station,
        // never between the camera and the top of the build.
        const visitors = new THREE.Group();
        scene.add(visitors);
        const arrayTwo = array.clone();
        arrayTwo.side = THREE.DoubleSide;
        const dark = new THREE.MeshBasicMaterial({ color: 0x050505 });
        sharedMats.push(arrayTwo, dark);
        type Visitor = { obj: THREE.Object3D; t: number; life: number; keep?: boolean; step: (v: Visitor, dt: number) => void };
        let flying: Visitor[] = [];
        // a place in view that follows the top of the build: across (a share of
        // the screen's half width there), up, and how far behind the station
        const inView = (across: number, up: number, behind: number, out: THREE.Vector3) => {
            const depth = camDist * 1.177 + behind;
            const half = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
            return out.copy(camTarget).addScaledVector(fwd, behind).addScaledVector(camRight, across * half).addScaledVector(camUp, up);
        };
        // a craft, merged into a mesh per material
        type Put = (mat: THREE.Material, geo: THREE.BufferGeometry, x?: number, y?: number, z?: number) => void;
        const craft = (make: (put: Put) => void) => {
            const g = new THREE.Group();
            const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
            make((mat, geo, x = 0, y = 0, z = 0) => {
                geo.translate(x, y, z);
                if (!parts.has(mat)) parts.set(mat, []);
                parts.get(mat)!.push(geo);
            });
            for (const [mat, geos] of parts) {
                const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
                geos.forEach((x) => x.dispose());
                mesh.castShadow = true;
                g.add(mesh);
            }
            return g;
        };
        const cellsPanel = (w: number, h: number) => {
            const p = new THREE.PlaneGeometry(w, h);
            const uv = p.getAttribute("uv") as THREE.BufferAttribute;
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
            return p;
        };
        // (each points its nose along +y)
        const dragon = () =>
            craft((put) => {
                put(radiator, new THREE.CylinderGeometry(0.17, 0.36, 0.42, 32), 0, 0, 0);
                put(radiator, new THREE.SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.21, 0);
                put(dark, new THREE.CylinderGeometry(0.37, 0.37, 0.04, 32), 0, -0.23, 0);
                put(arrayTwo, new THREE.CylinderGeometry(0.36, 0.36, 0.36, 32, 1, true), 0, -0.43, 0);
                put(radiator, new THREE.CylinderGeometry(0.365, 0.365, 0.03, 32), 0, -0.62, 0);
            });
        const hubble = () =>
            craft((put) => {
                put(metal, new THREE.CylinderGeometry(0.42, 0.42, 1.3, 32), 0, 0.15, 0);
                put(metal, new THREE.CylinderGeometry(0.46, 0.46, 0.55, 32), 0, -0.75, 0);
                put(dark, new THREE.CircleGeometry(0.4, 32).rotateX(-Math.PI / 2), 0, 0.81, 0);
                put(radiator, new THREE.BoxGeometry(0.03, 0.5, 0.84).rotateZ(-0.6), 0.18, 0.95, 0);
                [-1, 1].forEach((side) => {
                    put(metal, new THREE.BoxGeometry(0.5, 0.03, 0.03), side * 0.65, -0.3, 0);
                    put(arrayTwo, cellsPanel(0.5, 1.7).rotateY(Math.PI / 2), side * 0.95, -0.3, 0);
                });
            });
        const gps = () =>
            craft((put) => {
                put(skins.foil, sizedBox(0.5, 0.55, 0.5));
                put(radiator, new THREE.CylinderGeometry(0.06, 0.14, 0.2, 12), 0, -0.37, 0);
                [-1, 1].forEach((side) => {
                    put(metal, new THREE.BoxGeometry(0.4, 0.03, 0.03), side * 0.45, 0, 0);
                    put(arrayTwo, cellsPanel(1.1, 0.5), side * 1.2, 0, 0);
                });
            });
        const orion = () =>
            craft((put) => {
                put(metal, new THREE.CylinderGeometry(0.15, 0.4, 0.4, 32), 0, 0.3, 0);
                put(radiator, new THREE.CylinderGeometry(0.4, 0.4, 0.5, 32), 0, -0.15, 0);
                put(metal, new THREE.CylinderGeometry(0.1, 0.2, 0.22, 16), 0, -0.51, 0);
                for (let i = 0; i < 4; i++) put(arrayTwo, cellsPanel(1.1, 0.3).translate(0.95, 0, 0).rotateY(Math.PI / 4 + (i * Math.PI) / 2), 0, -0.15, 0);
            });
        const ease = (k: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
        const fly = (v: Visitor) => {
            flying.push(v);
            return v;
        };
        // a Crew Dragon, in from the side to the module above the hub, where it stays
        const dockDragon = () => {
            const l = layers[1];
            if (!l) return;
            const d = dragon();
            d.rotation.z = Math.PI / 2; // its nose toward the station
            const at = l.w / 2 + 0.38;
            l.group.add(d);
            let docked = false;
            fly({
                obj: d,
                t: 0,
                life: 6,
                keep: true,
                step: (v) => {
                    const e = ease(v.t / 6);
                    d.position.set(at + (1 - e) * 9, 0, -(1 - e) * 2.5);
                    d.rotation.x = (1 - e) * 0.5;
                    if (v.t >= 5.9 && !docked) {
                        docked = true;
                        sfxDock();
                    }
                },
            });
        };
        // A supply ship: in from the side to wait near the top; then, on a
        // Perfect, in to the module's side to stay, or away up and out
        type Supply = { obj: THREE.Object3D; t: number; at: "wait" | "dock" | "leave"; from: THREE.Vector3; v: Visitor };
        let supply: Supply | null = null;
        const hold = new THREE.Vector3();
        const callSupply = () => {
            const obj = dragon();
            obj.scale.setScalar(0.72);
            obj.rotation.z = -Math.PI / 2;
            visitors.add(obj);
            const v: Visitor = {
                obj,
                t: 0,
                life: Infinity,
                step: (me) => {
                    if (s.at === "wait") {
                        inView(-1.7 + 1.2 * ease(me.t / 1.6), 0.9 + Math.sin(me.t * 1.6) * 0.08, 1.2, obj.position);
                        return;
                    }
                    const k = ease((me.t - s.t) / (s.at === "dock" ? 1.4 : 2));
                    if (s.at === "dock") obj.position.lerpVectors(s.from, hold.set(0, 0, dockZ), k);
                    else {
                        inView(-0.5 - 1.6 * k, 0.9 + k * 5, 1.2, obj.position);
                        obj.rotation.z = -Math.PI / 2 + k * 1.6;
                        if (k >= 1) me.life = 0;
                    }
                    if (s.at === "dock" && k >= 1) {
                        me.life = 0;
                        sfxDock();
                    }
                },
            };
            let dockZ = 0;
            const s: Supply = { obj, t: 0, at: "wait", from: new THREE.Vector3(), v };
            fly(v);
            supply = s;
            settle = (l) => {
                s.t = v.t;
                s.at = l ? "dock" : "leave";
                if (!l) return;
                // (it goes with the module it docks to)
                v.keep = true;
                l.group.attach(obj);
                s.from.copy(obj.position);
                dockZ = l.d / 2 + 0.33;
                obj.rotation.set(-Math.PI / 2, 0, 0);
            };
        };
        let settle: (l: Layer | null) => void = () => {};
        const settleSupply = (l: Layer | null) => {
            settle(l);
            supply = null;
        };
        // something crossing behind the station, from one side of the view to the other
        const crossing = (obj: THREE.Object3D, from: number, to: number, up: number, behind: number, time: number, spin: THREE.Vector3, delay = 0) => {
            obj.visible = false;
            visitors.add(obj);
            fly({
                obj,
                t: -delay,
                life: time,
                step: (v, dt) => {
                    obj.visible = v.t >= 0;
                    inView(from + (to - from) * Math.max(0, v.t / time), up, behind, obj.position);
                    obj.rotation.x += spin.x * dt;
                    obj.rotation.y += spin.y * dt;
                    obj.rotation.z += spin.z * dt;
                },
            });
        };
        // the ring of geostationary comsats, a little above the top when it's
        // made, for the station to rise through (wider than the camera's
        // circle round the station, so none come between it and the build)
        const geoRing = (y: number) => {
            const ring = craft((put) => {
                const N = 40;
                const R = 22;
                for (let i = 0; i < N; i++) {
                    const a = (i / N) * Math.PI * 2 + (i % 3) * 0.02;
                    const place = (geo: THREE.BufferGeometry, x: number, yy: number, z: number) => geo.translate(x, yy, z).rotateY(-(a + Math.PI / 2)).translate(R * Math.cos(a), (i % 4) * 0.25 - 0.4, R * Math.sin(a));
                    put(skins.foil, place(sizedBox(0.5, 0.5, 0.45), 0, 0, 0));
                    put(radiator, place(new THREE.CylinderGeometry(0.02, 0.24, 0.12, 16).rotateX(Math.PI / 2), 0, 0, -0.3), 0, 0, 0);
                    [-1, 1].forEach((side) => put(arrayTwo, place(cellsPanel(1.5, 0.42), side * 1.05, 0, 0)));
                }
            });
            ring.position.y = y;
            station.add(ring);
            fly({ obj: ring, t: 0, life: Infinity, keep: true, step: (_, dt) => (ring.rotation.y += dt * 0.012) });
        };
        const alongside = () => {
            const o = orion();
            visitors.add(o);
            fly({
                obj: o,
                t: 0,
                life: 18,
                step: (v) => {
                    const t = v.t;
                    const across = t < 5 ? -1.5 + 0.88 * ease(t / 5) : t < 12 ? -0.62 : -0.62 - 1.1 * ease((t - 12) / 5) ** 1.5;
                    const up = 0.8 + Math.sin(t * 0.8) * 0.15 + (t > 12 ? 7 * ease((t - 12) / 5) ** 2 : 0);
                    inView(across, up, 3, o.position);
                    o.rotation.set(0.25, t * 0.05, -0.2);
                },
            });
        };
        // what comes by at each height
        const visit = (n: number) => {
            if (n === 2) {
                dockDragon();
                setNote({ text: "Crew Dragon, docking", at: Date.now() });
            } else if (n === 3) {
                const h = hubble();
                h.scale.setScalar(1.3);
                h.rotation.z = Math.PI / 2 - 0.3;
                crossing(h, -1.4, 1.4, 4.8, 16, 16, new THREE.Vector3(0.05, 0.08, 0));
            } else if (n === MARKS[2].n) {
                setBelts(Date.now());
                sfxCrackle();
            } else if (n === MARKS[3].n) {
                (
                    [
                        [10, 3.2, 12, 0],
                        [22, -1.5, 14, 1.6],
                        [34, 5.5, 16, 3],
                    ] as const
                ).forEach(([behind, up, time, delay]) => crossing(gps(), 1.4, -1.4, up, behind, time, new THREE.Vector3(0.1, 0.15, 0.05), delay));
            } else if (n === MARKS[4].n - 3) geoRing(layers[layers.length - 1].y + 3 * H);
            else if (n === MARKS[6].n) alongside();
        };
        // a meteor shower below, now and then, while the Earth is still close
        let showerAt = 0;
        let showered = true;

        // ---- controls: a tap, a click, Space or Enter -------------------------
        const onKey = (e: KeyboardEvent) => {
            // (not while signing the leaderboard)
            if ((e.target as HTMLElement | null)?.tagName === "INPUT") return;
            const k = e.key.toLowerCase();
            if (k === "m") {
                setMuted(!isMuted());
                setMutedState(isMuted());
                return;
            }
            if (k === "p" && !e.repeat) return pause.toggle();
            // (Enter or Space on a button is that button's, not a launch)
            if (phase !== "playing" && (e.target as HTMLElement | null)?.closest?.("button, a")) return;
            if ((k === " " || k === "enter") && !e.repeat) {
                e.preventDefault();
                if (pause.held()) return pause.resume();
                place();
            }
        };
        window.addEventListener("keydown", onKey);
        const cv = renderer.domElement;
        cv.style.touchAction = "manipulation";
        const onDown = () => place();
        cv.addEventListener("pointerdown", onDown);

        const fit = () => {
            const w = el.clientWidth;
            const h = el.clientHeight;
            renderer.setSize(w, h, false);
            renderer.domElement.style.width = "100%";
            renderer.domElement.style.height = "100%";
            camera.aspect = w / h;
            camera.fov = w / h < 0.9 ? 55 : 40;
            camera.updateProjectionMatrix();
        };
        fit();
        const ro = new ResizeObserver(fit);
        ro.observe(el);

        // ---- the loop --------------------------------------------------------
        let raf = 0;
        let last = performance.now();
        let shadowSize = 0;
        let heldFrames = 0;
        const loop = (now: number) => {
            raf = requestAnimationFrame(loop);
            const frameMs = now - last;
            const dt = Math.min(0.05, frameMs / 1000);
            last = now;
            if (document.hidden) return;
            // paused: the picture stays as it was
            if (pause.held()) {
                if (++heldFrames % 12 === 1) renderer.render(scene, camera);
                return;
            }
            if (phase === "playing") quality.frame(frameMs);
            // the sliding module, back and forth
            if (moving && phase === "playing" && sim.moving) {
                const at = movingAt(sim, clock() - moving.since);
                moving.group.position.set(at.x, at.y, at.z);
            }
            // the pieces, tumbling away and fading
            for (const f of falling) {
                f.v.y -= 9.8 * dt * 0.6;
                f.mesh.position.addScaledVector(f.v, dt);
                f.mesh.rotation.x += f.spin.x * dt;
                f.mesh.rotation.y += f.spin.y * dt;
                f.mesh.rotation.z += f.spin.z * dt;
                f.life -= dt;
            }
            // fittings growing into place (a little past full size, then settling)
            for (const f of growing) {
                f.t = Math.min(1, f.t + dt / 0.7);
                const e = 1 + 2.2 * Math.pow(f.t - 1, 3) + 1.2 * Math.pow(f.t - 1, 2);
                f.g.scale.setScalar(Math.max(0.001, e));
            }
            growing = growing.filter((f) => f.t < 1);
            // the wing-tip lights, blinking
            const blink = (now / 1000) % 1.6 < 0.12 ? 1 : 0.08;
            navRed.opacity = navGreen.opacity = blink;
            falling = falling.filter((f) => {
                if (f.life > 0) return true;
                station.remove(f.mesh);
                disposeGroup(f.mesh);
                return false;
            });
            // the camera: at the top of the build, and pulled back to show it all when it's over
            const topY = layers.length ? layers[layers.length - 1].y : 0;
            const height = topY + H;
            const wantY = phase === "over" ? height / 2 : topY;
            const wantDist = phase === "over" ? Math.max(16, height * 1.6 + 8) : phase === "ready" ? 18 : 16;
            camTarget.y += (wantY - camTarget.y) * Math.min(1, dt * 2.5);
            camDist += (wantDist - camDist) * Math.min(1, dt * 1.8);
            camera.position.set(Math.cos(Math.PI / 4) * camDist, camTarget.y + camDist * 0.62, Math.sin(Math.PI / 4) * camDist);
            if (shake > 0) {
                camera.position.x += (Math.random() - 0.5) * shake;
                camera.position.y += (Math.random() - 0.5) * shake;
                shake = Math.max(0, shake - dt * 1.4);
            }
            camera.lookAt(0, camTarget.y, 0);
            // between builds the station turns slowly in the sunlight; while
            // building it comes back square to the camera
            if (phase === "playing") turn -= turn * Math.min(1, dt * 4);
            else turn += dt / 9;
            station.rotation.y = turn;
            // the sun's shadows, over whatever is in view
            const size = Math.max(9, camDist * 0.75);
            if (Math.abs(size - shadowSize) > 0.5) {
                shadowSize = size;
                const c = sun.shadow.camera;
                c.left = c.bottom = -size;
                c.right = c.top = size;
                c.far = size * 4 + 60;
                c.updateProjectionMatrix();
            }
            sun.target.position.set(0, camTarget.y, 0);
            sun.position.copy(sunDir).multiplyScalar(size * 2 + 30).add(sun.target.position);
            // the Earth and the sky stay where they are as the build rises;
            // as it climbs, the Earth shrinks away (to the lower left, so it's
            // still seen beside the station) and the Moon grows
            climb += (score() - climb) * Math.min(1, dt * 2);
            const alt = altitude(climb);
            const shrink = Math.min(1, (1.3 * (EARTH_KM + MARKS[0].km)) / (EARTH_KM + alt));
            camera.getWorldDirection(fwd);
            camRight.crossVectors(fwd, camera.up).normalize();
            camUp.crossVectors(camRight, fwd);
            onScreen(camera.aspect < 0.9 ? -0.35 : -0.5, -0.55, earthAway);
            earthDir.copy(EARTH_NEAR).lerp(earthAway, 1 - THREE.MathUtils.smoothstep(shrink, 0.3, 1)).normalize();
            earth.position.copy(earthDir).multiplyScalar(EARTH_AT.length()).add(camTarget);
            earth.scale.setScalar(shrink);
            air.scale.setScalar(shrink);
            airMat.uniforms.uR.value = EARTH_R * shrink;
            airMat.uniforms.uH.value = EARTH_R * 0.012 * shrink;
            earthShine.intensity = 0.55 * Math.sqrt(shrink);
            air.position.copy(earth.position);
            airMat.uniforms.uCenter.value.copy(earth.position);
            const toMoon = Math.max(Math.abs(MARKS[MARKS.length - 1].km - alt), 7000);
            onScreen(camera.aspect < 0.9 ? 0.4 : 0.55, 0.6, moonDir);
            moon.position.copy(camera.position).addScaledVector(moonDir, 2500);
            moon.scale.setScalar(2500 * Math.tan(Math.atan(MOON_KM / toMoon)));
            // the visitors, on their way
            for (const v of flying) {
                v.t += dt;
                v.step(v, dt);
            }
            flying = flying.filter((v) => {
                if (v.t < v.life) return true;
                if (!v.keep) {
                    visitors.remove(v.obj);
                    disposeGroup(v.obj);
                }
                return false;
            });
            if (phase === "playing" && !showered && score() < 10 && clock() > showerAt) {
                showered = true;
                setShower(Date.now());
                setNote({ text: "A meteor shower, below", at: Date.now() });
            }
            stars.position.copy(camera.position);
            if (live) {
                // (the ISS moves on: the Earth turns after it, smoothly)
                if (haveFix) {
                    if (liveSnap) earth.quaternion.copy(liveTurn);
                    else earth.quaternion.slerp(liveTurn, Math.min(1, dt * 0.8));
                    liveSnap = false;
                    // the real Sun, where it is from here; in Earth's shadow the
                    // station dims too (a soft fill stays, so it can be played)
                    sunDir.copy(sunLocal).applyQuaternion(earth.quaternion).normalize();
                    const lit = THREE.MathUtils.smoothstep(sunDir.dot(upW), -0.42, -0.26);
                    sun.intensity += (0.35 + 2.85 * lit - sun.intensity) * Math.min(1, dt * 2);
                    ambient.intensity = 0.12 + 0.25 * (1 - lit);
                }
                auroraMat.uniforms.uTime.value = now / 1000;
            } else earth.rotateY(dt * 0.004);
            earthMat.uniforms.uCloudShift.value += dt * 0.0004;
            renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(loop);
        // the shaders of all that turns up later (special modules, their
        // fittings, every visitor), built now rather than as each appears
        {
            const later = new THREE.Group();
            (["solar", "dome", "port"] as const).forEach((k) => later.add(makeModule(1, 1, 1, k)));
            [0, 3].forEach((k) => later.add(makeModule(1, 1, k, null)));
            later.add(dragon(), hubble(), gps(), orion(), new THREE.Sprite(navRed), new THREE.Mesh(dishGeo, dish), new THREE.Mesh(new THREE.BoxGeometry(), lit));
            warm(renderer, scene, camera, later);
            later.children.forEach((c) => c instanceof THREE.Group && disposeGroup(c));
            warm(renderer, scene, camera);
        }
        // a hub to look at on the title screen
        layers.push(addLayer({ group: null as unknown as THREE.Group, w: BASE, d: BASE, x: 0, z: 0, y: 0 }, 0));
        pushHud();

        return () => {
            stopIss?.();
            pause.dispose();
            window.clearTimeout(giveUp);
            cancelAnimationFrame(raf);
            ro.disconnect();
            window.removeEventListener("keydown", onKey);
            cv.removeEventListener("pointerdown", onDown);
            scene.traverse((o) => {
                const m = o as THREE.Mesh;
                m.geometry?.dispose();
                const mat = m.material as THREE.Material | undefined;
                if (mat && !sharedMats.includes(mat)) mat.dispose();
            });
            Object.values(earthMat.uniforms).forEach((u) => (u.value as THREE.Texture)?.isTexture && (u.value as THREE.Texture).dispose());
            [white.map, white.normal, grey.map, grey.normal, foilNormal, cellMap, navGlow].forEach((t) => t.dispose());
            dishGeo.dispose();
            sharedMats.forEach((m) => m.dispose());
            sky.dispose();
            env.dispose();
            renderer.dispose();
            renderer.domElement.remove();
        };
    }, []);

    if (noGl) return <NoWebGL onExit={onExit} title="Stack the Station" />;
    return (
        <div className="fixed inset-0 z-50 bg-black text-white">
            <div ref={mount} className={`absolute inset-0 transition-opacity duration-700 ${loaded ? "opacity-100" : "opacity-0"}`} aria-label="Stack the Station: a 3D game" role="application" />
            {!loaded && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <p className="animate-pulse font-mono text-xs uppercase tracking-[0.3em] text-teal-300/80">Fuelling up…</p>
                </div>
            )}

            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center p-6 text-center">
                <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-teal-300/80">Modules</p>
                <p className="font-display text-5xl font-bold"><Odometer value={hud.score} /></p>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-500">Best <Odometer value={hud.best} /></p>
                {hud.phase !== "ready" && <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.2em] text-sky-200/80">Altitude {km(altitude(hud.score))}</p>}
                {hud.daily && over && (
                    <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.15em] text-sky-200/80">
                        The real ISS is over {Math.abs(over.lat).toFixed(1)}° {over.lat >= 0 ? "N" : "S"}, {Math.abs(over.lon).toFixed(1)}° {over.lon >= 0 ? "E" : "W"}
                        {over.shadow ? " · in Earth's shadow" : " · in sunlight"}
                    </p>
                )}
                {hud.perfect > 0 && hud.phase === "playing" && (
                    <p key={hud.perfect} className="mt-3 animate-[arcade-hit_1.1s_ease-out_forwards] font-mono text-sm uppercase tracking-[0.3em] text-amber-300">
                        Perfect{hud.streak > 1 ? ` ×${hud.streak}` : ""}
                    </p>
                )}
            </div>

            {hud.phase === "playing" && hud.score === 0 && <p className="pointer-events-none absolute inset-x-0 bottom-20 text-center font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-300 sm:hidden">Tap to drop</p>}
            {/* what's acting on the module sliding now */}
            {hud.phase === "playing" && hud.effect && (
                <div className="pointer-events-none absolute inset-x-0 bottom-20 flex justify-center px-4 sm:bottom-16">
                    <p key={`${hud.effect}-${hud.score}`} className={`animate-[arcade-pop_0.25s_ease-out] rounded-full border bg-black/60 px-4 py-1.5 text-center font-mono text-[11px] uppercase tracking-[0.15em] backdrop-blur ${EFFECTS[hud.effect].look}`}>
                        {EFFECTS[hud.effect].text}
                    </p>
                </div>
            )}

            {/* the climb: a mark passed */}
            {hud.phase === "playing" && note && (
                <div key={`note-${note.at}`} className="pointer-events-none absolute inset-x-0 top-[12.5rem] flex animate-[arcade-hit_3.5s_ease-in_forwards] justify-center px-4">
                    <p className="rounded-full border border-sky-300/30 bg-black/50 px-4 py-1.5 text-center font-mono text-[11px] uppercase tracking-[0.2em] text-sky-100 backdrop-blur">{note.text}</p>
                </div>
            )}
            {/* through the radiation belts: a faint glow */}
            {belts > 0 && hud.phase === "playing" && (
                <div
                    key={`belts-${belts}`}
                    aria-hidden
                    className="pointer-events-none absolute inset-0 animate-[arcade-glow_5s_ease-in-out_forwards] mix-blend-screen"
                    style={{
                        background:
                            "repeating-linear-gradient(-24deg, rgba(120,255,190,0) 0px, rgba(120,255,190,0.14) 28px, rgba(120,255,190,0) 64px), radial-gradient(120% 70% at 25% 100%, rgba(80,255,170,0.4), transparent 65%), radial-gradient(100% 60% at 85% 0%, rgba(180,110,255,0.35), transparent 65%)",
                    }}
                />
            )}
            {/* a meteor shower, burning up in the air below */}
            {shower > 0 && hud.phase === "playing" && (
                <div key={`shower-${shower}`} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 overflow-hidden">
                    {Array.from({ length: 16 }, (_, i) => (
                        <span
                            key={i}
                            className="absolute block h-[2px] w-36 animate-[arcade-meteor_1.1s_ease-in_forwards] rounded-full bg-gradient-to-r from-white via-amber-200/80 to-transparent opacity-0 shadow-[0_0_8px_rgba(255,220,150,0.9)]"
                            style={{ left: `${15 + ((i * 37) % 75)}%`, top: `${5 + ((i * 53) % 70)}%`, animationDelay: `${(i * 0.29) % 3.6}s` }}
                        />
                    ))}
                </div>
            )}
            {/* and how far up it is */}
            {hud.phase !== "ready" && <Altimeter n={hud.score} />}

            <div className="absolute bottom-4 left-4 flex gap-2 sm:bottom-6 sm:left-6">
                <button type="button" onClick={onExit} className="rounded-full border border-white/15 bg-black/50 px-4 py-2 text-sm text-neutral-200 backdrop-blur hover:border-white/30 hover:text-white">
                    ← Arcade
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setMuted(!isMuted());
                        setMutedState(isMuted());
                    }}
                    aria-label={muted ? "Sound on" : "Mute"}
                    className="rounded-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-neutral-200 backdrop-blur hover:border-white/30 hover:text-white"
                >
                    {muted ? "🔇" : "🔊"}
                </button>
                <FullscreenButton className="rounded-full border border-white/15 bg-black/50 px-3 py-2 text-sm text-neutral-200 backdrop-blur hover:border-white/30 hover:text-white" />
                {hud.phase === "playing" && <PauseButton onClick={() => pauser.current?.pause()} />}
            </div>
            <PauseScreen pause={paused} onExit={onExit} onResume={() => pauser.current?.resume()} note="The module will come in again from its side." />
            {hud.phase === "playing" && (
                <p className="pointer-events-none absolute bottom-5 right-6 font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-500">
                    <span className="hidden sm:inline">Space, Enter or click to drop · P pause · M mute</span>
                    
                </p>
            )}

            {hud.phase !== "playing" && loaded && (
                // a tap anywhere starts, as well as the button
                <div className="pointer-events-none absolute inset-0 flex items-end justify-center p-6 pb-24 sm:items-center sm:pb-6">
                    <div className="pointer-events-auto max-w-sm rounded-2xl border border-teal-400/25 bg-black/60 p-6 text-center backdrop-blur-md">
                        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-teal-300/80">{hud.phase === "over" ? (hud.daily ? "Build over · today's station" : "Build over") : "Crew arcade · 03"}</p>
                        <h1 className="font-display mt-2 text-3xl font-bold">{hud.phase === "over" ? `${hud.score} modules` : "Stack the Station"}</h1>
                        {hud.phase === "over" && hud.newBest && <p className="mt-1 text-sm text-amber-300">Your tallest station yet!</p>}
                        {hud.phase === "over" &&
                            (hud.daily ? (
                                <Board key="daily" game="stack-daily" day={todayKey()} score={hud.score} drops={hud.drops} title="Today's station" format={(n) => `${n} ${n === 1 ? "module" : "modules"}`} />
                            ) : (
                                <Board key="all" game="stack-station" score={hud.score} drops={hud.drops} format={(n) => `${n} ${n === 1 ? "module" : "modules"}`} />
                            ))}
                        <p className="mt-3 text-sm leading-relaxed text-neutral-300">
                            Drop each module onto the one below. Whatever hangs over the edge is sliced off, so line them up. Land one exactly for a Perfect. A module with a band of light is a special one: it helps with the next.
                        </p>
                        <div className="mt-5 flex flex-wrap justify-center gap-2">
                            <button type="button" onClick={() => start.current(hud.phase === "over" ? undefined : false)} className="rounded-full bg-teal-400 px-6 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-teal-300">
                                {hud.phase === "over" ? "Build again" : "Start building"}
                            </button>
                            {/* the same station for everyone today, with its own board */}
                            <button
                                type="button"
                                onClick={() => start.current(!(hud.phase === "over" && hud.daily))}
                                className="rounded-full border border-teal-300/40 px-5 py-2.5 text-sm text-teal-200 hover:border-teal-300/70"
                            >
                                {hud.phase === "over" && hud.daily ? "Build the open one" : "Today's station"}
                            </button>
                        </div>
                        {hud.phase !== "over" && (
                            <p className="mt-3 text-xs leading-snug text-sky-200/80">
                                Today&apos;s station floats over wherever the real ISS is right now, in real daylight or darkness
                                {space?.kp != null ? `, under today's aurora: space weather is ${kpWords(space.kp)} (Kp ${space.kp})` : ""}.
                                {space?.people ? ` ${space.people} people are in space right now: stack ${space.people} to fit them all.` : ""}
                            </p>
                        )}
                        {hud.phase === "over" && hud.daily && !!space?.people && (
                            <p className={`mt-3 text-xs leading-snug ${hud.score >= space.people ? "text-emerald-300" : "text-sky-200/80"}`}>
                                {hud.score >= space.people
                                    ? `Everyone aboard: ${space.people} people are in space right now, and your station holds them all.`
                                    : `${space.people} people are in space right now: ${space.people - hud.score} more ${space.people - hud.score === 1 ? "module" : "modules"} to fit them all.`}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

/** The altimeter, up the right edge: the marks from the ISS's height to the Moon's, and the station climbing it. */
function Altimeter({ n }: { n: number }) {
    // up the bar by modules, so the marks come evenly; past the Moon it creeps on toward the top
    const TOP = 58;
    const last = MARKS[MARKS.length - 1].n;
    const up = (k: number) => `${((k <= last ? k : last + (TOP - last) * (1 - Math.exp(-(k - last) / 8))) / TOP) * 100}%`;
    const next = MARKS.find((m) => m.n > n);
    return (
        <div aria-hidden className="pointer-events-none absolute bottom-14 right-4 top-44 w-40 sm:right-6 sm:top-32">
            <div
                className="absolute -inset-y-6 -left-6 -right-6 bg-gradient-to-l from-black/55 via-black/35 to-transparent"
                style={{ maskImage: "linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)" }}
            />
            <div className="absolute bottom-0 right-2 top-0 w-px bg-white/15" />
            <div className="absolute bottom-0 right-2 w-px bg-sky-300/60 transition-[height] duration-700 ease-out" style={{ height: up(n) }} />
            {MARKS.map((m) => {
                const passed = n >= m.n;
                return (
                    <div key={m.name} className={`absolute right-0 flex translate-y-1/2 items-center gap-2 transition-opacity duration-500 ${passed ? "opacity-100" : "opacity-50"} ${m === next ? "" : "max-sm:hidden"}`} style={{ bottom: up(m.n) }}>
                        <span className="text-right font-mono text-[9px] uppercase leading-tight tracking-[0.12em] text-neutral-300">
                            {m.name}
                            <span className="block text-neutral-500">{km(m.km)}</span>
                        </span>
                        <span className={`block h-2 w-2 shrink-0 rounded-full ${m.name === "The Moon" ? "bg-neutral-200 shadow-[0_0_6px_rgba(255,255,255,0.7)]" : passed ? "bg-sky-300" : "bg-white/40"}`} />
                    </div>
                );
            })}
            <span className="absolute -top-1 right-0.5 -translate-y-full font-mono text-[12px] leading-none text-neutral-500">∞</span>
            {/* the station */}
            <span className="absolute right-2 block h-2.5 w-2.5 translate-x-1/2 translate-y-1/2 rotate-45 border border-sky-100 bg-sky-300/80 shadow-[0_0_8px_rgba(125,211,252,0.9)] transition-[bottom] duration-700 ease-out" style={{ bottom: up(n) }} />
        </div>
    );
}
