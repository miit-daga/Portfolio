"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { trackEvent } from "@/lib/track";
import { NoWebGL } from "./no-webgl";
import { reportError } from "@/lib/report-error";
import { Board } from "./board";
import { dailyMission, dayKey } from "./assist-daily";
import { decodeChallenge, encodeChallenge, type Challenge } from "./challenge";
import { isMuted, setMuted, sfxArrive, sfxDeny, sfxFlyby, sfxHit, sfxLaunch, sfxOver } from "./sound";
import { FullscreenButton } from "./fullscreen";
import { EDGE, MAX_PIECES, OWN, PALETTE, canBeFlyby, canBeTarget, canMove, decodeMission, loadDraft, pieceName, pieceRadius, pieceRoom, saveDraft, sendable, snap, toLevel, wrongWith, type Piece } from "./own-mission";
import { award, awardStars, logPlay, paintNow } from "./logbook";
import { makePause, PauseButton, PauseScreen, RUNNING, type Pause, type PauseControl } from "./pause";
import { makeQuality } from "./quality";
import { PopCheck, SwapText } from "@/components/ui/copied-swap";
import { alignStars, glowTexture, laterTexture, loadTexture, rockGeometry, rockMaterial, skyTexture, starPoints, rush, startSharpening, warm } from "./space";
import { KMS, LEVELS, VMAX, arriveRadius, bodyAt, fly, launch, passRadius, ringsOf, speedAgainst, step, type Body, type Kind, type Level, type Probe } from "./assist-sim";

// Gravity Assist: send a probe from Earth to another world, bending its path
// round the planets on the way. Drag back from anywhere to aim (the further,
// the faster), and let go to launch; the dotted line shows where the first
// stretch will go. Later missions have planets moving round the Sun, and ask
// for flybys on the way. Two sections, open from the start: the solar system (15 missions, two of them ISRO's) and deep space (10, round black holes), each mission with up to three stars for
// arriving in few launches. The physics is in assist-sim.ts. An arrival can be
// watched again as a film, the camera riding along; and a player can lay out a
// mission of their own (own-mission.ts), fly it, and send it to a friend.

const PROGRESS_KEY = "arcade-assist";
const STARS_KEY = "arcade-assist-stars"; // the total, for the arcade's card
const FULL_PULL = 0.3; // a pull this much of the screen's shorter side is full power

type Phase = "menu" | "aim" | "flying" | "done" | "film" | "edit";
type Shot = { angle: number; power: number; t: number };
type Result = {
    kind: "arrived" | "crashed" | "lost";
    body?: string;
    stars?: number;
    top?: number;
    skipped?: string;
    rings?: boolean;
    tooFast?: number;
    time?: number; // today's sky: its flight time, in hundredths
    flight?: number; // any arrival's flight time, in hundredths
    shot?: Shot;
    challenge?: { theirs: number; beat: boolean };
};
// The mission of the day is level -1; the best time today is kept here
const DAILY = -1;
const DAILY_BEST_KEY = "arcade-assist-daily";
function dailyBest(day: string): number | null {
    try {
        const b = JSON.parse(localStorage.getItem(DAILY_BEST_KEY) || "null");
        return b && b.day === day ? Number(b.cs) : null;
    } catch {
        return null;
    }
}
const fmtTime = (cs: number) => `${(cs / 100).toFixed(2)} s`;
// the mission being laid out, as the page shows it
type Draft = { pieces: Piece[]; picked: number; wrong: string | null };
type Hint = "idle" | "searching" | "shown" | "none";
type Hud = { phase: Phase; level: number; launches: number; power: number; speed: number; against: number; result: Result | null; stars: number[]; passed: boolean[]; warn: number; hint: Hint; challenge: number | null };

const NAMES: Record<Kind, string> = { blackhole: "the black hole", sun: "the Sun", mercury: "Mercury", venus: "Venus", uranus: "Uranus", earth: "Earth", moon: "the Moon", mars: "Mars", jupiter: "Jupiter", saturn: "Saturn", neptune: "Neptune", rock: "an asteroid" };
const MAPS: Partial<Record<Kind, string>> = {
    earth: "planet-earth.jpg",
    mercury: "planet-mercury.jpg",
    venus: "planet-venus.jpg",
    uranus: "planet-uranus.jpg",
    moon: "planet-moon.webp",
    mars: "planet-mars.jpg",
    jupiter: "planet-jupiter.jpg",
    saturn: "planet-saturn.jpg",
    neptune: "planet-neptune.jpg",
};
// each world's air, if it has any to speak of, and its tilt
const AIR: Partial<Record<Kind, [number, number, number, number]>> = {
    earth: [0.35, 0.6, 1, 1],
    neptune: [0.4, 0.7, 1, 0.9],
    jupiter: [0.95, 0.85, 0.7, 0.35],
    saturn: [0.95, 0.88, 0.7, 0.3],
    mars: [1, 0.65, 0.45, 0.35],
    venus: [1, 0.9, 0.65, 0.9],
    uranus: [0.6, 0.9, 1, 0.7],
};
// (Saturn stands upright, so its rings lie flat in the plane of play: what you see is what you hit)
const TILT: Partial<Record<Kind, number>> = { earth: 0.41, mars: 0.44, jupiter: 0.05, neptune: 0.49, moon: 0.03, uranus: 1.71, venus: 3.1 };

// the simulation's plane (x across, y up) in the scene: y becomes -z
const toWorld = (x: number, y: number, v = new THREE.Vector3()) => v.set(x, 0, -y);

function loadProgress(): number[] {
    try {
        const s = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "[]");
        if (Array.isArray(s)) return LEVELS.map((_, i) => Number(s[i]) || 0);
    } catch {
        /* ignore */
    }
    return LEVELS.map(() => 0);
}
// Two sections, each open from the start, its missions opening in turn
const SECTIONS = [
    { id: "solar", title: "Solar system" },
    { id: "deep", title: "Deep space" },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];
const sectionOf = (i: number): SectionId => LEVELS[i]?.section ?? "solar";
const inSection = (id: SectionId) => LEVELS.map((_, i) => i).filter((i) => sectionOf(i) === id);
/** Where mission i sits in its section (1-based), and how many the section has. */
const placeOf = (i: number) => {
    const list = inSection(sectionOf(i));
    return { n: list.indexOf(i) + 1, of: list.length };
};
const unlocked = (stars: number[], i: number) => {
    const list = inSection(sectionOf(i));
    const k = list.indexOf(i);
    return k === 0 || stars[list[k - 1]] > 0;
};
/** "Mars", "Jupiter and Saturn": the flybys named. */
const listNames = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "");
const bare = (k: Kind) => NAMES[k].replace(/^the /, "");
/** A body's name without "the", for short labels ("Flyby captured giant"). */
const bareOf = (b: Body) => (b.name ?? NAMES[b.kind]).replace(/^the /, "");
/** What a body is called: its own name out in deep space, else its planet's. */
const called = (b: Body) => b.name ?? NAMES[b.kind];

// The glow of a world's air against space: the density of air along each line
// of sight, thinning with height, lit on the side toward the sun
const airFrag = /* glsl */ `
    uniform vec3 uCenter;
    uniform float uR;
    uniform vec3 uSun;
    uniform vec4 uColour;
    varying vec3 vW;
    void main() {
        vec3 rd = normalize(vW - cameraPosition);
        vec3 oc = uCenter - cameraPosition;
        vec3 p = cameraPosition + rd * max(dot(oc, rd), 0.0);
        float h = max(length(p - uCenter) - uR, 0.0);
        float dens = exp(-h / (uR * 0.05));
        float s = dot(normalize(p - uCenter), normalize(uSun - uCenter));
        gl_FragColor = vec4(uColour.rgb * dens * smoothstep(-0.35, 0.25, s) * uColour.a * 1.4, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;
// A black hole's accretion disk: gas swirling in, faster toward the middle,
// white-hot at its inner edge and cooling to orange, and brighter on the side
// coming toward you (the pattern is read round a circle, so it has no seam)
const diskFrag = /* glsl */ `
    uniform float uTime;
    uniform float uIn;
    uniform float uOut;
    varying vec2 vP;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
        float r = length(vP);
        float t = clamp((r - uIn) / (uOut - uIn), 0.0, 1.0);
        float a = atan(vP.y, vP.x);
        float turn = a - uTime * (0.9 / (0.25 + t));
        vec2 c = vec2(cos(turn), sin(turn));
        float streak = n2(c * 3.0 + r * 1.4) * 0.6 + n2(c * 7.0 + r * 3.1) * 0.4;
        float heat = pow(1.0 - t, 2.2);
        vec3 col = mix(vec3(1.0, 0.33, 0.05), vec3(1.0, 0.93, 0.78), heat);
        float doppler = 0.5 + 0.5 * sin(a + 0.7);
        float edge = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.7, 1.0, t));
        gl_FragColor = vec4(col * (0.18 + heat * 1.2) * (0.35 + streak) * (0.12 + doppler * 1.25) * edge, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;
// The Sun: churning granules, darker toward its edge, far brighter than anything else
const sunFrag = /* glsl */ `
    uniform float uTime;
    varying vec3 vP;
    varying vec3 vN;
    varying vec3 vW;
    float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
    }
    void main() {
        float mu = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0);
        vec3 p = normalize(vP);
        float g = n3(p * 3.0 + uTime * 0.06) * 0.55 + n3(p * 9.0 - uTime * 0.1) * 0.3 + n3(p * 24.0 + uTime * 0.2) * 0.15;
        vec3 limb = mix(vec3(1.0, 0.3, 0.04), vec3(1.0, 0.72, 0.3), pow(mu, 0.6));
        vec3 c = limb * mix(0.7, 1.35, g * g * 1.4) * (0.45 + 0.55 * pow(mu, 0.5)) * 1.05;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;

export default function GravityAssist({ onExit }: { onExit: () => void }) {
    const mount = useRef<HTMLDivElement>(null);
    // the power, shown by the finger (or pointer) while dragging back, set
    // straight on the element so dragging never re-renders the page
    const pullRef = useRef<HTMLDivElement>(null);
    const [hud, setHud] = useState<Hud>({ phase: "menu", level: 0, launches: 0, power: 0, speed: 0, against: 0, result: null, stars: LEVELS.map(() => 0), passed: [], warn: 0, hint: "idle", challenge: null });
    // a challenge link that no longer flies true (the mission has changed), or has closed
    const [challengeNote, setChallengeNote] = useState<string | null>(null);
    const [shared, setShared] = useState<"idle" | "copied" | "failed">("idle");
    const [muted, setMutedState] = useState(isMuted);
    const [loaded, setLoaded] = useState(false);
    // whether the open mission's planets are in (on a slow line, one opened
    // before the rest of the pictures have arrived waits for its own)
    const [mapsIn, setMapsIn] = useState(true);
    const [noGl, setNoGl] = useState(false);
    const [paused, setPaused] = useState<Pause>(RUNNING);
    const pauser = useRef<PauseControl | null>(null);
    // an own mission: being laid out, and the one being flown (and whose it is)
    const [draft, setDraft] = useState<Draft>({ pieces: [], picked: -1, wrong: null });
    const [own, setOwn] = useState<{ level: Level; pieces: Piece[]; mine: boolean } | null>(null);
    const maker = useRef<{ edit: () => void; add: (k: Kind) => void; set: (p: Partial<Piece>) => void; remove: () => void; reset: () => void; fly: () => void; film: () => void }>({ edit() {}, add() {}, set() {}, remove() {}, reset() {}, fly() {}, film() {} });
    const api = useRef<{ open: (i: number) => void; begin: () => void; retry: () => void; next: () => void; menu: () => void; daily: (l: Level) => void; hint: () => void; launch: () => void }>({ open() {}, begin() {}, retry() {}, next() {}, menu() {}, daily() {}, hint() {}, launch() {} });
    // Today's sky: fetched from the server, so everyone flies the same one
    const [today] = useState(() => dayKey());
    const [dailyLevel, setDailyLevel] = useState<Level | null>(null);
    const [dailyState, setDailyState] = useState<"idle" | "loading">("idle");
    const [bestToday, setBestToday] = useState<number | null>(null);
    useEffect(() => setBestToday(dailyBest(today)), [today, hud.result]);
    const playDaily = async () => {
        if (dailyLevel) return api.current.daily(dailyLevel);
        setDailyState("loading");
        let level: Level;
        try {
            const r = await fetch(`/api/assist-daily?day=${today}`);
            level = (await r.json()).level;
            if (!level?.bodies) throw new Error("no level");
        } catch {
            // (offline: the same mission, laid out here)
            level = dailyMission(today);
        }
        setDailyLevel(level);
        setDailyState("idle");
        api.current.daily(level);
    };

    useEffect(() => {
        const el = mount.current;
        if (!el) return;
        let stars = loadProgress();

        // ---- the scene -------------------------------------------------------
        // (no 3D graphics in this browser: say so, rather than crash)
        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        } catch (e) {
            reportError("assist", "no-webgl", e);
            setNoGl(true);
            return;
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x000000);
        renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; // (asking stops the page till they're built)
        rush(renderer, true);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        el.appendChild(renderer.domElement);
        renderer.domElement.style.display = "block";
        renderer.domElement.classList.add("game-canvas");
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(36, 1, 1, 3000);
        let ready = false;
        const manager = new THREE.LoadingManager(() => {
            ready = true;
            setLoaded(true);
            loadTheRest();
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
            if (!ready) reportError("assist", "stuck-loading", `still loading: ${[...waiting].join(", ") || "?"}`);
            setLoaded(true);
            loadTheRest();
        }, 12_000);
        const loader = new THREE.TextureLoader(manager);

        const sky = skyTexture(renderer, loader);
        scene.background = sky;
        scene.backgroundIntensity = 0.6;
        scene.backgroundRotation.set(2.411, 1.018, 1.482);
        const starField = starPoints(2500, manager);
        alignStars(starField, scene.backgroundRotation);
        (starField.material as THREE.ShaderMaterial).uniforms.uScale.value = renderer.getPixelRatio();
        scene.add(starField);
        const quality = makeQuality(renderer, (ratio) => ((starField.material as THREE.ShaderMaterial).uniforms.uScale.value = ratio));

        // The mission it opens on: where the player left off, or a challenge
        // link's. The loading screen waits for that one's planets; the other
        // planets come right behind, then the sharper sky
        const first = Math.max(0, stars.findIndex((s) => s === 0));
        const code = new URLSearchParams(window.location.search).get("c");
        const linked = code ? decodeChallenge(code) : null;
        const sentCode = new URLSearchParams(window.location.search).get("m");
        const sent = sentCode ? decodeMission(sentCode) : null;
        const opening = new Set<Kind>(LEVELS[first].bodies.map((b) => b.kind));
        if (linked && (!linked.day || linked.day === dayKey())) (linked.day ? dailyMission(linked.day) : LEVELS[linked.level])?.bodies.forEach((b) => opening.add(b.kind));
        sent?.pieces.forEach((b) => opening.add(b.kind));
        const maps = new Map<Kind, THREE.Texture>();
        const later = new Map<Kind, (done: () => void) => void>();
        (Object.keys(MAPS) as Kind[]).forEach((k) => {
            if (opening.has(k)) return void maps.set(k, loadTexture(renderer, loader, MAPS[k]!));
            const { texture, load } = laterTexture(renderer, MAPS[k]!);
            maps.set(k, texture);
            later.set(k, load);
        });
        const checkMaps = () => setMapsIn(!level.bodies.some((b) => later.has(b.kind)));
        let restAsked = false;
        let restGiveUp = 0;
        const loadTheRest = () => {
            if (restAsked) return;
            restAsked = true;
            if (!later.size) return startSharpening(manager, renderer);
            const settle = (kinds: Kind[]) => {
                kinds.forEach((k) => later.delete(k));
                checkMaps();
                if (!later.size) startSharpening(manager, renderer);
            };
            [...later].forEach(([k, load]) => load(() => settle([k])));
            // (as above: a stalled one doesn't hold a mission back for ever)
            restGiveUp = window.setTimeout(() => settle([...later.keys()]), 12_000);
        };
        const ringTex = loadTexture(renderer, loader, "saturn-ring.png");
        const glowWarm = glowTexture("rgba(255,190,110,1)", "rgba(255,110,20,0)");
        const glowProbe = glowTexture("rgba(220,245,255,1)", "rgba(120,200,255,0)");
        const glowBang = glowTexture("rgba(255,230,190,1)", "rgba(255,110,40,0)");
        // a black hole's photon ring: light bent all the way round, a thin bright circle
        const photonRing = (() => {
            const c = document.createElement("canvas");
            c.width = c.height = 256;
            const g = c.getContext("2d")!;
            const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
            grad.addColorStop(0, "rgba(0,0,0,0)");
            grad.addColorStop(0.6, "rgba(0,0,0,0)");
            grad.addColorStop(0.69, "rgba(255,236,200,0.95)");
            grad.addColorStop(0.75, "rgba(255,160,70,0.45)");
            grad.addColorStop(1, "rgba(255,120,40,0)");
            g.fillStyle = grad;
            g.fillRect(0, 0, 256, 256);
            const t = new THREE.CanvasTexture(c);
            t.colorSpace = THREE.SRGBColorSpace;
            return t;
        })();
        const rockGeos = [5, 17, 29, 43].map(rockGeometry);
        const rockMat = rockMaterial();
        const planetGeo = new THREE.SphereGeometry(1, 96, 48);
        const airGeo = new THREE.SphereGeometry(1.25, 64, 32);

        scene.add(new THREE.AmbientLight(0x8090b0, 0.05));
        // when the Sun isn't in a mission, it is off to the left
        const farSun = new THREE.DirectionalLight(0xfff4e6, 3.2);
        farSun.position.set(-0.8, 0.55, 0.25);
        scene.add(farSun);
        const sunLight = new THREE.PointLight(0xfff1e0, 3.6, 0, 0);
        scene.add(sunLight);

        // ---- a mission's worlds ---------------------------------------------
        type Shown = { body: Body; group: THREE.Group; spin?: THREE.Object3D; hot?: THREE.ShaderMaterial; air?: THREE.ShaderMaterial; ring?: THREE.LineLoop; ringMat?: THREE.LineDashedMaterial; goalMat?: THREE.LineDashedMaterial };
        let level: Level = LEVELS[0];
        let levelIndex = 0;
        let lastMission = 0; // the numbered mission to go back to from the daily one
        let shown: Shown[] = [];
        const world = new THREE.Group();
        scene.add(world);
        const sunPos = new THREE.Vector3(-1000, 700, -300);
        const tmp = new THREE.Vector3();
        const circle = (r: number, mat: THREE.LineBasicMaterial | THREE.LineDashedMaterial) => {
            const pts = Array.from({ length: 129 }, (_, i) => new THREE.Vector3(Math.cos((i / 128) * Math.PI * 2) * r, 0.02, Math.sin((i / 128) * Math.PI * 2) * r));
            const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mat);
            line.computeLineDistances();
            return line;
        };
        const clearWorld = () => {
            world.traverse((o) => {
                const m = o as THREE.Mesh;
                if (m.geometry && m.geometry !== planetGeo && m.geometry !== airGeo && !rockGeos.includes(m.geometry)) m.geometry.dispose();
                const mat = m.material as THREE.Material | undefined;
                if (mat && mat !== rockMat) mat.dispose();
            });
            world.clear();
            shown = [];
        };
        const build = (i: number, given?: Level) => {
            clearWorld();
            levelIndex = i;
            level = given ?? LEVELS[i];
            if (i >= 0) lastMission = i;
            const sun = level.bodies.find((b) => b.kind === "sun");
            farSun.visible = !sun;
            sunLight.visible = !!sun;
            if (sun) toWorld(sun.at![0], sun.at![1], sunPos).setY(0);
            else sunPos.set(-1000, 700, -300);
            sunLight.position.copy(sunPos);
            level.bodies.forEach((b, bi) => {
                const group = new THREE.Group();
                const s: Shown = { body: b, group };
                if (b.kind === "rock") {
                    const m = new THREE.Mesh(rockGeos[bi % rockGeos.length], rockMat);
                    m.scale.setScalar(b.r * 1.1);
                    m.rotation.set(bi, bi * 2, bi * 3);
                    group.add(m);
                    s.spin = m;
                } else if (b.kind === "blackhole") {
                    // the shadow, black: what you see is what you hit
                    const hole = new THREE.Mesh(planetGeo, new THREE.MeshBasicMaterial({ color: 0x000000 }));
                    hole.scale.setScalar(b.r);
                    group.add(hole);
                    // the disk, flat in the plane of play
                    const inner = b.r * 1.35;
                    const outer = b.r * 3.8;
                    s.hot = new THREE.ShaderMaterial({
                        uniforms: { uTime: { value: 0 }, uIn: { value: inner }, uOut: { value: outer } },
                        vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
                        fragmentShader: diskFrag,
                        transparent: true,
                        depthWrite: false,
                        blending: THREE.AdditiveBlending,
                        side: THREE.DoubleSide,
                    });
                    const disk = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 160, 6), s.hot);
                    disk.rotation.x = -Math.PI / 2;
                    group.add(disk);
                    const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: photonRing, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
                    ring.scale.setScalar(b.r * 3.6);
                    group.add(ring);
                } else if (b.kind === "sun") {
                    const m = new THREE.Mesh(
                        planetGeo,
                        new THREE.ShaderMaterial({
                            uniforms: { uTime: { value: 0 } },
                            vertexShader: "varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
                            fragmentShader: sunFrag,
                        }),
                    );
                    m.scale.setScalar(b.r);
                    group.add(m);
                    s.spin = m;
                    // its glow, and the faint corona beyond
                    [
                        [2.4, 1],
                        [3.4, 0.8],
                        [5.5, 0.6],
                        [13, 0.32],
                    ].forEach(([k, o]) => {
                        const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowWarm, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o }));
                        g.scale.setScalar(b.r * k);
                        group.add(g);
                    });
                } else {
                    const axis = new THREE.Group();
                    axis.rotation.z = TILT[b.kind] ?? 0;
                    const m = new THREE.Mesh(planetGeo, new THREE.MeshStandardMaterial({ map: maps.get(b.kind), roughness: 1, metalness: 0 }));
                    m.scale.setScalar(b.r);
                    axis.add(m);
                    group.add(axis);
                    s.spin = m;
                    if (b.kind === "saturn") {
                        const { inner, outer } = ringsOf(b)!;
                        const rg = new THREE.RingGeometry(inner, outer, 160, 1);
                        const uv = rg.getAttribute("uv") as THREE.BufferAttribute;
                        const p = rg.getAttribute("position") as THREE.BufferAttribute;
                        for (let k = 0; k < uv.count; k++) uv.setXY(k, (Math.hypot(p.getX(k), p.getY(k)) - inner) / (outer - inner), 0.5);
                        const ring = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, roughness: 1, depthWrite: false }));
                        ring.rotation.x = -Math.PI / 2;
                        axis.add(ring);
                    }
                    const air = AIR[b.kind];
                    if (air) {
                        const mat = new THREE.ShaderMaterial({
                            uniforms: { uCenter: { value: new THREE.Vector3() }, uR: { value: b.r }, uSun: { value: sunPos }, uColour: { value: new THREE.Vector4(...air) } },
                            vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
                            fragmentShader: airFrag,
                            side: THREE.BackSide,
                            transparent: true,
                            depthWrite: false,
                            blending: THREE.AdditiveBlending,
                        });
                        const a = new THREE.Mesh(airGeo, mat);
                        a.scale.setScalar(b.r);
                        group.add(a);
                        s.air = mat;
                    }
                }
                // the target's capture ring (grey until the flybys are done), and
                // the rings of flybys still to make
                if (bi === level.target) {
                    // (drawn over the planet and its glow, so all of it shows)
                    s.goalMat = new THREE.LineDashedMaterial({ color: 0x5eead4, dashSize: 0.8, gapSize: 0.6, transparent: true, opacity: 0.7, depthTest: false });
                    const goal = circle(arriveRadius(level, b), s.goalMat);
                    goal.renderOrder = 10;
                    group.add(goal);
                }
                if (level.flyby?.includes(bi)) {
                    s.ringMat = new THREE.LineDashedMaterial({ color: 0xfbbf24, dashSize: 0.6, gapSize: 0.8, transparent: true, opacity: 0.6 });
                    s.ring = circle(passRadius(b), s.ringMat);
                    group.add(s.ring);
                }
                world.add(group);
                // and the path of anything in orbit
                if (b.orbit) {
                    const o = circle(b.orbit.R, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1 }));
                    toWorld(b.orbit.around[0], b.orbit.around[1], o.position);
                    world.add(o);
                }
                shown.push(s);
            });
            checkMaps();
            warm(renderer, scene, camera);
            // faint orbits, where a mission draws them (today's sky)
            for (const g of level.guides ?? []) {
                const o = circle(g.R, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07 }));
                toWorld(g.around[0], g.around[1], o.position);
                world.add(o);
            }
            fit();
        };

        // ---- the probe, its path, and the aim --------------------------------
        const probeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowProbe, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        probeGlow.scale.setScalar(2.2);
        probeGlow.visible = false;
        scene.add(probeGlow);
        const bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBang, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        bang.visible = false;
        scene.add(bang);
        let bangAge = 0;
        const trailMat = new LineMaterial({ color: paintNow().id === "standard" ? 0x9fe8ff : paintNow().trail, linewidth: 2.5, transparent: true, opacity: 0.9, depthWrite: false });
        const ghostMat = new LineMaterial({ color: 0x8090a0, linewidth: 1.5, transparent: true, opacity: 0.35, depthWrite: false });
        const aimMat = new LineMaterial({ color: 0x5eead4, linewidth: 3, transparent: true, opacity: 0.95, depthWrite: false });
        let trail: Line2 | null = null;
        let trailDrawn = 0;
        let ghost: Line2 | null = null;
        let aimLine: Line2 | null = null;
        const makeLine = (pts: number[], mat: LineMaterial) => {
            const g = new LineGeometry();
            g.setPositions(pts);
            const l = new Line2(g, mat);
            l.computeLineDistances();
            scene.add(l);
            // (the aim is drawn over the other lines, so it's added again after a new one)
            aimLine = drop(aimLine);
            return l;
        };
        // A line that changes every frame (the trail, the aim): the same
        // buffer written again, with room for `room` stretches, instead of a
        // new line each time
        const liveLine = (mat: LineMaterial, room: number) => {
            const g = new LineGeometry();
            const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(room * 6), 6, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
            g.setAttribute("instanceStart", new THREE.InterleavedBufferAttribute(buf, 3, 0));
            g.setAttribute("instanceEnd", new THREE.InterleavedBufferAttribute(buf, 3, 3));
            g.instanceCount = 0;
            const l = new Line2(g, mat);
            l.frustumCulled = false; // (its bounds aren't kept up)
            scene.add(l);
            return l;
        };
        const lineBuffer = (l: Line2) => (l.geometry.getAttribute("instanceStart") as THREE.InterleavedBufferAttribute).data;
        /** The trail: the path so far, and on to where the probe is now. */
        const drawTrail = (x: number, y: number, z: number) => {
            const n = path.length / 3; // its stretches, the last one to the probe
            if (!trail || lineBuffer(trail).count < n) {
                const room = trail ? lineBuffer(trail).count * 2 : 512;
                trail = drop(trail);
                trail = liveLine(trailMat, Math.max(room, n));
                trailDrawn = 0;
            }
            const buf = lineBuffer(trail);
            const a = buf.array as Float32Array;
            // (from the last one drawn, which ended at the probe, not at a point of the path)
            const from = Math.max(0, trailDrawn - 1);
            for (let i = from; i < n; i++) {
                const end = i === n - 1;
                a[i * 6] = path[i * 3];
                a[i * 6 + 1] = path[i * 3 + 1];
                a[i * 6 + 2] = path[i * 3 + 2];
                a[i * 6 + 3] = end ? x : path[i * 3 + 3];
                a[i * 6 + 4] = end ? y : path[i * 3 + 4];
                a[i * 6 + 5] = end ? z : path[i * 3 + 5];
            }
            buf.addUpdateRange(from * 6, (n - from) * 6);
            buf.needsUpdate = true;
            trail.geometry.instanceCount = n;
            trailDrawn = n;
        };
        const drop = (l: Line2 | null) => {
            if (!l) return null;
            scene.remove(l);
            l.geometry.dispose();
            return null;
        };
        // the dotted line ahead: where the first stretch of the flight goes
        const DOTS = 60;
        const dotPos = new Float32Array(DOTS * 3);
        const dotCol = new Float32Array(DOTS * 3);
        const dotGeo = new THREE.BufferGeometry();
        dotGeo.setAttribute("position", new THREE.BufferAttribute(dotPos, 3));
        dotGeo.setAttribute("color", new THREE.BufferAttribute(dotCol, 3));
        const dots = new THREE.Points(dotGeo, new THREE.PointsMaterial({ map: glowProbe, size: 7, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        dots.frustumCulled = false;
        scene.add(dots);

        // ---- play -------------------------------------------------------------
        let phase: Phase = "menu";
        let t = 0;
        let angle = 0;
        let power = 0.55;
        let probe: Probe | null = null;
        let launches = 0;
        let result: Result | null = null;
        let path: number[] = [];
        let fast = false;
        let warnAt = 0;
        let shot: Shot = { angle: 0, power: 0, t: 0 };
        // A friend's challenge: their shot, its course drawn in gold, their time
        let challenge: (Challenge & { idx: number; cs: number }) | null = null;
        let challengeFreeze = false;
        let challengeLine: Line2 | null = null;
        const challengeMat = new LineMaterial({ color: 0xfbbf24, linewidth: 2.5, transparent: true, opacity: 0.55, depthWrite: false });
        // The hint: a winning shot found by flying the nearest ones first, set
        // as the aim, with the start of its course drawn in gold. While it's
        // shown, moving planets wait, so it stays true until the launch. A
        // mission flown with a hint is worth two stars at most
        let hint: Hint = "idle";
        let hintUsed = false;
        let hintJob = 0;
        let hintFreeze = false;
        let hintLine: Line2 | null = null;
        const hintMat = new LineMaterial({ color: 0xfcd34d, linewidth: 3, transparent: true, opacity: 0.75, depthWrite: false });
        const clearHint = () => {
            hintJob++;
            hintFreeze = false;
            hintLine = drop(hintLine);
            if (hint !== "idle") hint = "idle";
        };
        let stepAcc = 0;
        let sinceTrail = 0;
        // the replay: the winning shot flown again, the camera riding along
        type Film = { p: Probe; acc: number; k: number; rate: number; after: number; age: number; dir: THREE.Vector3; at: THREE.Vector3; from: THREE.Vector3; look: THREE.Vector3; up: THREE.Vector3 };
        let film: Film | null = null;
        // an own mission: the pieces laid out, the one picked, and the sender's time
        let pieces: Piece[] = loadDraft();
        let picked = -1;
        let ownTheirs: number | null = null;
        let ownMine = true;
        const pushHud = () =>
            setHud({
                phase,
                level: levelIndex,
                launches,
                power,
                speed: film ? Math.hypot(film.p.vx, film.p.vy) * KMS : probe ? Math.hypot(probe.vx, probe.vy) * KMS : power * VMAX * KMS,
                against: probe ? speedAgainst(probe, level.bodies[level.target]) * KMS : 0,
                result,
                stars: stars.slice(),
                passed: (level.flyby ?? []).map((k) => !!probe?.passed[k]),
                warn: warnAt,
                hint,
                challenge: levelIndex === OWN ? ownTheirs : challenge && challenge.idx === levelIndex ? challenge.cs : null,
            });
        // the first aim: straight at the target, at a middling speed
        const aimAtTarget = () => {
            if (level.target < 0) return;
            const e = bodyAt(level.bodies[level.start], t);
            const g = bodyAt(level.bodies[level.target], t);
            angle = Math.atan2(g[1] - e[1], g[0] - e[0]);
            power = 0.55;
        };
        const open = (i: number, given?: Level) => {
            clearHint();
            hintUsed = false;
            // (a challenge belongs to its own mission: going elsewhere drops it)
            challenge = null;
            challengeFreeze = false;
            challengeLine = drop(challengeLine);
            film = null;
            phase = "menu";
            build(i, given);
            probe = null;
            result = null;
            t = 0;
            launches = 0;
            trail = drop(trail);
            ghost = drop(ghost);
            aimAtTarget();
            pushHud();
        };
        const begin = () => {
            phase = "aim";
            result = null;
            pushHud();
        };
        const retry = () => {
            clearHint();
            if (challenge && challenge.idx === levelIndex) {
                // back to where the friend launched from
                t = challenge.t;
                challengeFreeze = true;
            }
            // the last attempt stays, faintly, to learn from
            if (path.length > 6) {
                ghost = drop(ghost);
                ghost = makeLine(path, ghostMat);
            }
            trail = drop(trail);
            path = [];
            probe = null;
            probeGlow.visible = false;
            result = null;
            warnAt = 0;
            phase = "aim";
            pushHud();
        };
        const next = () => {
            if (levelIndex < 0) return open(lastMission);
            // the next in this section; after its last, back to the missions
            const list = inSection(sectionOf(levelIndex));
            const at = list.indexOf(levelIndex);
            if (at === list.length - 1) return open(levelIndex);
            const n = list[at + 1];
            open(n);
            begin();
        };
        const fire = () => {
            if (phase !== "aim") return;
            clearHint();
            probe = launch(level, angle, power, t);
            shot = { angle, power, t };
            challengeFreeze = false;
            launches += 1;
            phase = "flying";
            path = [];
            trail = drop(trail);
            aimLine = drop(aimLine);
            probeGlow.visible = true;
            stepAcc = 0;
            sfxLaunch(power);
            pushHud();
        };
        const challengeResult = (cs: number) => (levelIndex === OWN ? (ownTheirs ? { theirs: ownTheirs, beat: cs < ownTheirs } : undefined) : challenge && challenge.idx === levelIndex ? { theirs: challenge.cs, beat: cs < challenge.cs } : undefined);
        // Open a friend's challenge: fly their shot here first, to time it and
        // be sure it still arrives (a mission can change after a link is made)
        const openChallenge = (c: Challenge): string | null => {
            let lvl: Level | undefined;
            let idx: number;
            if (c.day) {
                if (c.day !== dayKey()) return "That challenge was on another day's sky, which has closed. Here's today's.";
                lvl = dailyMission(c.day);
                idx = DAILY;
            } else {
                lvl = LEVELS[c.level];
                idx = c.level;
            }
            if (!lvl) return "That challenge is for a mission that isn't here any more.";
            const flight = fly(lvl, c.angle, c.power, c.t);
            if (flight.state !== "arrived") return "That challenge no longer flies true: the mission has changed since it was sent.";
            if (idx === DAILY) setDailyLevel(lvl);
            open(idx, idx === DAILY ? lvl : undefined);
            challenge = { ...c, idx, cs: Math.max(1, Math.round(flight.flight * 100)) };
            t = c.t;
            challengeFreeze = true;
            // their whole course, in gold
            const p = launch(lvl, c.angle, c.power, c.t);
            const pts: number[] = [p.x, 0.06, -p.y];
            let k = 0;
            while (p.state === "flying") {
                step(lvl, p);
                if (++k % 3 === 0) pts.push(p.x, 0.06, -p.y);
            }
            pts.push(p.x, 0.06, -p.y);
            if (pts.length >= 6) challengeLine = makeLine(pts, challengeMat);
            begin();
            return null;
        };
        const finish = () => {
            const p = probe!;
            const hit = p.hit >= 0 ? level.bodies[p.hit] : null;
            // it got to the target too soon: say which flybys it skipped
            const skipped = p.early ? listNames((level.flyby ?? []).filter((k) => !p.passed[k]).map((k) => bareOf(level.bodies[k]))) : undefined;
            if (p.state === "arrived" && levelIndex === DAILY) {
                // today's sky: a time, not stars
                const cs = Math.max(1, Math.round(p.flight * 100));
                const day = dayKey();
                const had = dailyBest(day);
                if (had === null || cs < had) {
                    try {
                        localStorage.setItem(DAILY_BEST_KEY, JSON.stringify({ day, cs }));
                    } catch {
                        /* ignore */
                    }
                }
                result = { kind: "arrived", body: called(level.bodies[level.target]), top: p.fastest * KMS, time: cs, flight: cs, shot, challenge: challengeResult(cs) };
                trackEvent("gravity_assist_daily", { day, seconds: Math.round(p.flight), launches });
                sfxArrive();
            } else if (p.state === "arrived" && levelIndex === OWN) {
                // an own mission: a time, and if it's yours it can be sent now
                const cs = Math.max(1, Math.round(p.flight * 100));
                result = { kind: "arrived", body: called(level.bodies[level.target]), top: p.fastest * KMS, time: cs, flight: cs, shot, challenge: challengeResult(cs) };
                if (ownMine) award("designer");
                sfxArrive();
            } else if (p.state === "arrived") {
                const earned = launches <= level.par ? 3 : launches <= level.par + 2 ? 2 : 1;
                // (a hint, or a friend's course shown, is worth two stars at most)
                const s = hintUsed || (challenge && challenge.idx === levelIndex) ? Math.min(2, earned) : earned;
                const cs = Math.max(1, Math.round(p.flight * 100));
                if (s > stars[levelIndex]) {
                    stars[levelIndex] = s;
                    try {
                        localStorage.setItem(PROGRESS_KEY, JSON.stringify(stars));
                        localStorage.setItem(STARS_KEY, String(stars.reduce((a, b) => a + b, 0)));
                    } catch {
                        /* ignore */
                    }
                }
                result = { kind: "arrived", body: called(level.bodies[level.target]), stars: s, top: p.fastest * KMS, flight: cs, shot, challenge: challengeResult(cs) };
                awardStars(stars, inSection("solar").length);
                trackEvent("gravity_assist_arrived", { mission: levelIndex + 1, name: level.name, stars: s, launches });
                sfxArrive();
            } else if (p.state === "crashed") {
                result = { kind: "crashed", body: hit ? (p.rings ? (hit.name ? `${hit.name}'s rings` : "Saturn's rings") : called(hit)) : "", skipped, rings: p.rings, tooFast: p.tooFast ? p.tooFast * KMS : undefined };
                bang.visible = true;
                bangAge = 0;
                toWorld(p.x, p.y, bang.position);
                probeGlow.visible = false;
                sfxHit();
            } else {
                result = { kind: "lost", skipped, tooFast: p.tooFast ? p.tooFast * KMS : undefined };
                sfxOver();
            }
            logPlay("assist");
            pause.clear();
            phase = "done";
            pushHud();
        };
        // ---- the film ---------------------------------------------------------
        const roll = () => {
            if (phase !== "done" || !result?.shot) return;
            const sh = result.shot;
            const whole = fly(level, sh.angle, sh.power, sh.t).flight;
            const p = launch(level, sh.angle, sh.power, sh.t);
            film = {
                p,
                acc: 0,
                k: 0,
                rate: Math.max(0.8, Math.min(2.2, whole / 13)), // (a long flight goes by a little quicker)
                after: 0,
                age: 0,
                dir: new THREE.Vector3(p.vx, 0, -p.vy).normalize(),
                at: new THREE.Vector3(),
                from: camera.position.clone(),
                look: new THREE.Vector3(),
                up: camera.up.clone(),
            };
            camera.getWorldDirection(film.look).multiplyScalar(60).add(camera.position);
            trail = drop(trail);
            ghost = drop(ghost);
            path = [p.x, 0.05, -p.y];
            probeGlow.visible = true;
            phase = "film";
            sfxLaunch(sh.power);
            pushHud();
        };
        const cut = () => {
            if (!film) return;
            film = null;
            phase = "done";
            t = probe ? probe.t : t;
            shown.forEach((s) => s.ring && (s.ring.visible = true));
            fit();
            pushHud();
        };
        const camAt = new THREE.Vector3();
        const camLook = new THREE.Vector3();
        const heading = new THREE.Vector3();
        const project = (dt: number) => {
            if (!film) return;
            const f = film;
            f.age += dt;
            if (f.p.state === "flying") {
                f.acc += dt * f.rate;
                while (f.acc > 0 && f.p.state === "flying") {
                    step(level, f.p);
                    f.acc -= 1 / 120;
                    if (++f.k % 3 === 0) path.push(f.p.x, 0.05, -f.p.y);
                }
            } else {
                f.after += dt;
                if (f.after > 3) return cut();
            }
            t = f.p.t;
            toWorld(f.p.x, f.p.y, f.at).setY(0.1);
            probeGlow.position.copy(f.at);
            if (path.length >= 6) drawTrail(f.p.x, 0.05, -f.p.y);
            // behind the probe and above it, easing into its turns; over the top of anything big
            heading.set(f.p.vx, 0, -f.p.vy).normalize();
            f.dir.lerp(heading, 1 - Math.exp(-dt * 2.6)).normalize();
            const back = 17 - Math.min(1, f.after / 3) * 3;
            const turn = f.after * 0.28;
            camAt.copy(f.dir).multiplyScalar(-back).applyAxisAngle(UP3, turn).add(f.at);
            let high = 7.5;
            for (const b of level.bodies) {
                bodyAt(b, t, bp2);
                const d = Math.hypot(bp2[0] - camAt.x, -bp2[1] - camAt.z);
                high = Math.max(high, 7.5 + b.r * 1.5 * Math.exp(-((d / (b.r * 2 + 1)) ** 2)));
            }
            camAt.y = high;
            camLook.copy(f.dir).multiplyScalar(7).add(f.at);
            // from the whole map, down to it
            const k = Math.min(1, f.age / 1.8);
            const e = k * k * (3 - 2 * k);
            if (k < 1) {
                camera.position.lerpVectors(f.from, camAt, e);
                camera.up.lerpVectors(f.up, UP3, e).normalize();
                camLook.lerpVectors(f.look, camLook, Math.min(1, e * 1.4));
            } else {
                camera.position.lerp(camAt, 1 - Math.exp(-dt * 5));
                camera.up.copy(UP3);
            }
            camera.lookAt(camLook);
            starField.position.copy(camera.position);
        };
        const UP3 = new THREE.Vector3(0, 1, 0);
        const bp2: [number, number] = [0, 0];
        // ---- laying out a mission ---------------------------------------------
        let halo: THREE.LineLoop | null = null;
        const haloMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false });
        const drawHalo = () => {
            if (halo) {
                scene.remove(halo);
                halo.geometry.dispose();
                halo = null;
            }
            const p = pieces[picked];
            if (phase !== "edit" || !p) return;
            halo = circle(pieceRadius(p.kind) * (p.kind === "saturn" ? 2.5 : 1.25) + 0.6, haloMat);
            halo.renderOrder = 11;
            toWorld(p.x, p.y, halo.position).setY(0.1);
            scene.add(halo);
        };
        const showDraft = () => {
            build(OWN, toLevel(pieces));
            drawHalo();
            saveDraft(pieces);
            setDraft({ pieces: pieces.map((p) => ({ ...p })), picked, wrong: wrongWith(pieces) });
        };
        const edit = () => {
            open(OWN, toLevel(pieces));
            ownMine = true;
            ownTheirs = null;
            phase = "edit";
            picked = -1;
            showDraft();
            pushHud();
        };
        const flyOwn = () => {
            if (wrongWith(pieces)) return;
            picked = -1;
            const lvl = toLevel(pieces);
            setOwn({ level: lvl, pieces: pieces.map((p) => ({ ...p })), mine: ownMine });
            open(OWN, lvl);
            drawHalo();
            begin();
        };
        maker.current = {
            edit,
            add: (kind) => {
                if (pieces.length >= MAX_PIECES) return;
                // somewhere clear, near the middle first
                const r = pieceRoom(kind);
                let spot = { x: 0, y: 0 };
                for (let i = 0; i < 400; i++) {
                    const a = i * 2.39996;
                    const d = Math.sqrt(i) * 2.4;
                    spot = { x: snap(Math.cos(a) * d, EDGE.x), y: snap(Math.sin(a) * d * 0.6, EDGE.y) };
                    if (pieces.every((p) => Math.hypot(p.x - spot.x, p.y - spot.y) > r + pieceRoom(p.kind) + 2)) break;
                }
                pieces.push({ kind, ...spot, target: canBeTarget(kind) && !pieces.some((p) => p.target) ? true : undefined });
                picked = pieces.length - 1;
                showDraft();
            },
            set: (change) => {
                const p = pieces[picked];
                if (!p) return;
                if (change.target) pieces.forEach((o) => (o.target = undefined));
                Object.assign(p, change);
                if (p.target) p.flyby = undefined;
                showDraft();
            },
            remove: () => {
                if (picked < 1) return; // (Earth stays: it's where the probe leaves from)
                pieces.splice(picked, 1);
                picked = -1;
                showDraft();
            },
            reset: () => {
                pieces = [{ kind: "earth", x: -40, y: -10 }];
                picked = -1;
                showDraft();
            },
            fly: flyOwn,
            film: roll,
        };
        const pause = makePause({ playing: () => phase === "flying", onChange: setPaused, onStop: () => (fast = false) });
        pauser.current = pause;
        const findHint = () => {
            if (phase !== "aim" || levelIndex === DAILY || hint === "searching") return;
            clearHint();
            const job = hintJob;
            hintFreeze = true;
            hint = "searching";
            pushHud();
            const at = t;
            // nearest first: angles out from the current aim, each at powers out from the current power
            const angles: number[] = [];
            for (let d = 0; d <= 180; d++) {
                angles.push(angle + (d * Math.PI) / 180);
                if (d && d < 180) angles.push(angle - (d * Math.PI) / 180);
            }
            const powers: number[] = [];
            for (let k = 0; k <= 45; k++)
                for (const sg of k ? [1, -1] : [1]) {
                    const pw = power + sg * k * 0.02;
                    if (pw >= 0.2 - 1e-9 && pw <= 1 + 1e-9) powers.push(pw);
                }
            let ai = 0;
            let pi = 0;
            const work = () => {
                if (job !== hintJob || phase !== "aim") return;
                // a little at a time, so nothing freezes, even on a phone
                const until = performance.now() + 10;
                while (performance.now() < until) {
                    if (ai >= angles.length) {
                        hint = "none";
                        hintFreeze = false;
                        pushHud();
                        return;
                    }
                    const a = angles[ai];
                    const pw = powers[pi];
                    if (++pi >= powers.length) {
                        pi = 0;
                        ai++;
                    }
                    if (fly(level, a, pw, at).state !== "arrived") continue;
                    angle = a;
                    power = pw;
                    hintUsed = true;
                    hint = "shown";
                    // the first 40% of its course
                    const p = launch(level, a, pw, at);
                    const pts: number[] = [p.x, 0.07, -p.y];
                    const whole = fly(level, a, pw, at).flight;
                    let k = 0;
                    while (p.state === "flying" && p.flight < whole * 0.4) {
                        step(level, p);
                        if (++k % 3 === 0) pts.push(p.x, 0.07, -p.y);
                    }
                    if (pts.length >= 6) hintLine = makeLine(pts, hintMat);
                    pushHud();
                    return;
                }
                window.setTimeout(work, 0);
            };
            work();
        };

        api.current = {
            hint: findHint,
            launch: () => fire(),
            open,
            begin,
            retry,
            next,
            menu: () => open(levelIndex < 0 ? lastMission : levelIndex),
            daily: (l: Level) => {
                open(DAILY, l);
                begin();
            },
        };

        // ---- controls ---------------------------------------------------------
        const ray = new THREE.Raycaster();
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const onPlane = (cx: number, cy: number, out: THREE.Vector3) => {
            const r = renderer.domElement.getBoundingClientRect();
            ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
            return ray.ray.intersectPlane(plane, out);
        };
        let drag: { px: number; py: number; at: THREE.Vector3 } | null = null;
        const cur = new THREE.Vector3();
        // laying out: the piece held, and where on it
        let held: { dx: number; dy: number } | null = null;
        const onDown = (e: PointerEvent) => {
            if (phase === "film") return cut();
            if (phase === "edit") {
                if (!onPlane(e.clientX, e.clientY, cur)) return;
                const x = cur.x;
                const y = -cur.z;
                // the nearest piece under the finger (small ones are given some room)
                let near = Infinity;
                picked = -1;
                pieces.forEach((p, i) => {
                    const d = Math.hypot(p.x - x, p.y - y) - Math.max(pieceRadius(p.kind) * 1.2, e.pointerType === "touch" ? 4.5 : 2.6);
                    if (d < 0 && d < near) {
                        near = d;
                        picked = i;
                    }
                });
                held = picked >= 0 ? { dx: pieces[picked].x - x, dy: pieces[picked].y - y } : null;
                if (held) renderer.domElement.setPointerCapture(e.pointerId);
                drawHalo();
                setDraft((d) => ({ ...d, picked }));
                return;
            }
            if (phase === "aim") {
                const at = new THREE.Vector3();
                if (!onPlane(e.clientX, e.clientY, at)) return;
                drag = { px: e.clientX, py: e.clientY, at };
                cur.copy(at); // (so a tap isn't read as a drag from last time)
                renderer.domElement.setPointerCapture(e.pointerId);
            } else if (phase === "flying") fast = true;
        };
        const onMove = (e: PointerEvent) => {
            if (phase === "edit") {
                const p = pieces[picked];
                if (!held || !p || !onPlane(e.clientX, e.clientY, cur)) return;
                p.x = snap(cur.x + held.dx, EDGE.x);
                p.y = snap(-cur.z + held.dy, EDGE.y);
                // (moved in place while it's held; laid out again when it's let go)
                const lvl = toLevel(pieces);
                level.bodies.forEach((b, i) => {
                    b.at = lvl.bodies[i].at;
                    b.orbit = lvl.bodies[i].orbit;
                });
                if (halo) toWorld(p.x, p.y, halo.position).setY(0.1);
                return;
            }
            if (!drag || phase !== "aim") return;
            if (!onPlane(e.clientX, e.clientY, cur)) return;
            // pulled back from where the finger went down: launch the other way
            const dx = drag.at.x - cur.x;
            const dy = -(drag.at.z - cur.z);
            const px = Math.hypot(e.clientX - drag.px, e.clientY - drag.py);
            if (px < 6) return;
            // your own aim now: the hint's course no longer applies
            if (hint === "shown") {
                clearHint();
                pushHud();
            }
            angle = Math.atan2(dy, dx);
            const r = renderer.domElement.getBoundingClientRect();
            power = THREE.MathUtils.clamp(px / (Math.min(r.width, r.height) * FULL_PULL), 0.1, 1);
            // above the finger, clear of the hand, kept on screen
            const tag = pullRef.current;
            if (tag) {
                const touch = e.pointerType === "touch";
                const x = THREE.MathUtils.clamp(e.clientX - r.left, 44, r.width - 44);
                const y = Math.max(28, e.clientY - r.top - (touch ? 84 : 36));
                tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
                tag.style.opacity = "1";
                const full = power >= 0.999;
                tag.firstElementChild!.textContent = `${Math.round(power * 100)}%`;
                tag.lastElementChild!.textContent = full ? "full power" : `${(power * VMAX * KMS).toFixed(1)} km/s`;
                tag.dataset.full = full ? "1" : "";
            }
            pushHud();
        };
        const onUp = () => {
            fast = false;
            if (phase === "edit") {
                if (held) showDraft();
                held = null;
                return;
            }
            if (pullRef.current) pullRef.current.style.opacity = "0";
            if (!drag) return;
            const moved = Math.hypot(cur.x - drag.at.x, cur.z - drag.at.z) > 0.01;
            drag = null;
            // a drag launches as aimed; a tap, while a hint shows, flies the hint
            if (moved || hint === "shown") fire();
        };
        const cv = renderer.domElement;
        cv.style.touchAction = "none";
        cv.addEventListener("pointerdown", onDown);
        cv.addEventListener("pointermove", onMove);
        cv.addEventListener("pointerup", onUp);
        cv.addEventListener("pointercancel", onUp);
        const onKey = (e: KeyboardEvent) => {
            // (not while signing the leaderboard)
            if ((e.target as HTMLElement | null)?.tagName === "INPUT") return;
            const k = e.key.toLowerCase();
            if (e.type === "keyup") {
                if (k === " " || k === "f") fast = false;
                return;
            }
            if (k === "m") {
                setMuted(!isMuted());
                setMutedState(isMuted());
                return;
            }
            // (Enter or Space on a button is that button's, not a launch)
            if ((phase === "menu" || phase === "done" || phase === "edit") && (k === " " || k === "enter") && (e.target as HTMLElement | null)?.closest?.("button, a")) return;
            if (k === "p" && phase === "flying" && !e.repeat) return pause.toggle();
            if (pause.held()) {
                if (k === " " || k === "enter") {
                    e.preventDefault();
                    if (!e.repeat) pause.resume();
                }
                return;
            }
            if (phase === "film") {
                if (!e.repeat) cut();
                return e.preventDefault();
            }
            if (phase === "edit") {
                if ((k === "delete" || k === "backspace") && picked > 0) maker.current.remove();
                return;
            }
            if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(k)) e.preventDefault();
            if (phase === "aim") {
                const fine = e.shiftKey ? 0.2 : 1;
                if (hint === "shown" && k.startsWith("arrow")) clearHint();
                if (k === "arrowleft") angle += (fine * Math.PI) / 180;
                if (k === "arrowright") angle -= (fine * Math.PI) / 180;
                if (k === "arrowup") power = Math.min(1, power + 0.02 * fine);
                if (k === "arrowdown") power = Math.max(0.1, power - 0.02 * fine);
                if ((k === " " || k === "enter") && !e.repeat) fire();
                if (k === "h" && !e.repeat) findHint();
                pushHud();
            } else if (phase === "flying") {
                if (k === " " || k === "f") fast = true;
                if (k === "r") retry();
            } else if (phase === "done" && (k === " " || k === "enter" || k === "r") && !e.repeat) {
                if (result?.kind === "arrived" && k !== "r") next();
                else retry();
            } else if (phase === "menu" && (k === " " || k === "enter") && !e.repeat) begin();
        };
        window.addEventListener("keydown", onKey);
        window.addEventListener("keyup", onKey);

        // ---- the view: the whole mission in frame, tilted a little ------------
        const fit = () => {
            const w = el.clientWidth;
            const h = el.clientHeight;
            renderer.setSize(w, h, false);
            renderer.domElement.style.width = "100%";
            renderer.domElement.style.height = "100%";
            camera.aspect = w / h;
            [trailMat, ghostMat, aimMat, hintMat, challengeMat].forEach((m) => m.resolution.set(w, h));
            // what must be seen: every body with its rings, and every orbit
            let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
            const add = (x: number, y: number, r: number) => {
                x0 = Math.min(x0, x - r);
                x1 = Math.max(x1, x + r);
                y0 = Math.min(y0, y - r);
                y1 = Math.max(y1, y + r);
            };
            for (const b of level.bodies) {
                if (b.orbit) add(b.orbit.around[0], b.orbit.around[1], b.orbit.R + b.r * 2);
                else add(b.at![0], b.at![1], level.flyby?.includes(level.bodies.indexOf(b)) ? passRadius(b) : b.kind === "sun" ? b.r * 2 : arriveRadius(level, b));
            }
            // laying one out: the whole board, so it holds still while pieces move
            if (phase === "edit") {
                x0 = -EDGE.x;
                x1 = EDGE.x;
                y0 = -EDGE.y;
                y1 = EDGE.y;
            }
            // on a tall screen the view turns, so the long way runs up it
            const tall = w / h < 0.9;
            const pitch = (62 * Math.PI) / 180;
            const back = tall ? new THREE.Vector3(-Math.cos(pitch), Math.sin(pitch), 0) : new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
            camera.up.set(tall ? 1 : 0, tall ? 0 : 1, 0);
            camera.fov = 36;
            camera.updateProjectionMatrix();
            // room for the words at the top and the buttons below
            const top = 1 - (phase === "edit" ? 260 : 220) / h;
            const bottom = -1 + (phase === "edit" ? 540 : 130) / h;
            const centre = new THREE.Vector3();
            const frame = (extra: [number, number][]) => {
                let a0 = x0, a1 = x1, b0 = y0, b1 = y1;
                for (const [x, y] of extra) {
                    a0 = Math.min(a0, x);
                    a1 = Math.max(a1, x);
                    b0 = Math.min(b0, y);
                    b1 = Math.max(b1, y);
                }
                toWorld((a0 + a1) / 2, (b0 + b1) / 2, centre);
                const corners = [
                    [a0, b0],
                    [a0, b1],
                    [a1, b0],
                    [a1, b1],
                ].map(([x, y]) => toWorld(x, y, new THREE.Vector3()));
                let lo = 20;
                let hi = 800;
                for (let k = 0; k < 30; k++) {
                    const d = (lo + hi) / 2;
                    camera.position.copy(centre).addScaledVector(back, d);
                    camera.lookAt(centre);
                    camera.updateMatrixWorld();
                    const ok = corners.every((c) => {
                        tmp.copy(c).project(camera);
                        return Math.abs(tmp.x) < 0.94 && tmp.y < top && tmp.y > bottom;
                    });
                    if (ok) hi = d;
                    else lo = d;
                }
                camera.position.copy(centre).addScaledVector(back, hi);
                camera.lookAt(centre);
                camera.updateMatrixWorld();
            };
            frame([]);
            // and room behind Earth for a full-strength pull with the mouse:
            // pulling back goes away from the rest of the mission, so the
            // frame takes in a pull's length that way (and 40° either side),
            // measured in pixels at the current zoom, a few times over
            if (phase === "edit") return void starField.position.copy(camera.position);
            const [ex, ey] = level.bodies[level.start].at!;
            let ox = ex - (x0 + x1) / 2;
            let oy = ey - (y0 + y1) / 2;
            const ol = Math.hypot(ox, oy) || 1;
            ox /= ol;
            oy /= ol;
            for (let pass = 0; pass < 3; pass++) {
                const a = toWorld(ex, ey, new THREE.Vector3()).project(camera);
                const b = toWorld(ex + 1, ey, new THREE.Vector3()).project(camera);
                const perUnit = Math.hypot(((b.x - a.x) * w) / 2, ((b.y - a.y) * h) / 2);
                const reach = (FULL_PULL * Math.min(w, h) + 24) / perUnit;
                frame(
                    [-0.7, 0, 0.7].map((t): [number, number] => [
                        ex + (ox * Math.cos(t) - oy * Math.sin(t)) * reach,
                        ey + (ox * Math.sin(t) + oy * Math.cos(t)) * reach,
                    ]),
                );
            }
            starField.position.copy(camera.position);
        };
        const ro = new ResizeObserver(fit);
        ro.observe(el);

        // ---- the loop ---------------------------------------------------------
        let raf = 0;
        let last = performance.now();
        let hudTimer = 0;
        let heldFrames = 0;
        const bp: [number, number] = [0, 0];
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
            if (phase === "flying" || phase === "film") quality.frame(frameMs);
            project(dt);
            if (phase === "flying" && probe) {
                stepAcc += dt * (fast ? 3 : 1);
                const before = probe.passed.slice();
                const wasEarly = probe.early;
                while (stepAcc > 0 && probe.state === "flying") {
                    step(level, probe);
                    stepAcc -= 1 / 120;
                    if (++sinceTrail >= 3) {
                        sinceTrail = 0;
                        path.push(probe.x, 0.05, -probe.y);
                    }
                }
                t = probe.t;
                if ((level.flyby ?? []).some((k) => probe!.passed[k] && !before[k])) {
                    sfxFlyby();
                    pushHud();
                }
                if (probe.early && !wasEarly && probe.state === "flying") {
                    warnAt = Date.now();
                    sfxDeny();
                    pushHud();
                }
                toWorld(probe.x, probe.y, probeGlow.position).setY(0.1);
                if (path.length >= 6) drawTrail(probe.x, 0.05, -probe.y);
                if (probe.state !== "flying") finish();
                hudTimer -= dt;
                if (hudTimer <= 0) {
                    hudTimer = 0.1;
                    pushHud();
                }
            } else if (film) {
                hudTimer -= dt;
                if (hudTimer <= 0) {
                    hudTimer = 0.1;
                    pushHud();
                }
            } else if (phase !== "done" && phase !== "edit" && !((hintFreeze || challengeFreeze) && phase === "aim")) t += dt;
            // the worlds, where they are now, turning
            for (const s of shown) {
                bodyAt(s.body, t, bp);
                toWorld(bp[0], bp[1], s.group.position);
                if (s.spin) s.spin.rotation.y += dt * (s.body.kind === "rock" ? 0.4 : s.body.kind === "sun" ? 0.02 : 0.12);
                if (s.air) (s.air.uniforms.uCenter.value as THREE.Vector3).copy(s.group.position);
                if (s.body.kind === "sun") (((s.spin as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uTime.value = now / 1000);
                if (s.hot) s.hot.uniforms.uTime.value = now / 1000;
                if (s.ringMat && probe) s.ringMat.color.set(probe.passed[level.bodies.indexOf(s.body)] ? 0x86efac : 0xfbbf24);
                if (s.ringMat && !probe) s.ringMat.color.set(0xfbbf24);
                if (s.goalMat) {
                    const ready = (level.flyby ?? []).every((k) => probe?.passed[k]);
                    s.goalMat.color.set(ready ? 0x5eead4 : 0x6b7280);
                    s.goalMat.opacity = film ? 0 : ready ? 0.75 : 0.5;
                }
                if (s.ring && film) s.ring.visible = false;
            }
            // aiming: the arrow from Earth, and the dotted path ahead
            let n = 0;
            if (phase === "aim" || phase === "menu") {
                const e = bodyAt(level.bodies[level.start], t);
                const r0 = level.bodies[level.start].r + 0.5;
                const len = r0 + 2 + power * 7;
                if (phase === "aim") {
                    aimLine ??= liveLine(aimMat, 1);
                    const buf = lineBuffer(aimLine);
                    (buf.array as Float32Array).set([e[0] + Math.cos(angle) * r0, 0.08, -(e[1] + Math.sin(angle) * r0), e[0] + Math.cos(angle) * len, 0.08, -(e[1] + Math.sin(angle) * len)]);
                    buf.needsUpdate = true;
                    aimLine.geometry.instanceCount = 1;
                } else aimLine = drop(aimLine);
                const p = launch(level, angle, power, t);
                let dist = 0;
                let px = p.x;
                let py = p.y;
                for (let k = 0; k < 900 && p.state === "flying" && n < DOTS && dist < 34; k++) {
                    step(level, p);
                    dist += Math.hypot(p.x - px, p.y - py);
                    px = p.x;
                    py = p.y;
                    if (k % 5 === 4) {
                        dotPos.set([p.x, 0.06, -p.y], n * 3);
                        const f = (1 - dist / 34) * (phase === "aim" ? 1 : 0.4);
                        dotCol.set([0.62 * f, 0.9 * f, 1 * f], n * 3);
                        n++;
                    }
                }
            } else aimLine = drop(aimLine);
            dotGeo.setDrawRange(0, n);
            dotGeo.attributes.position.needsUpdate = true;
            dotGeo.attributes.color.needsUpdate = true;
            // a crash: a flash that swells and fades
            if (bang.visible) {
                bangAge += dt;
                bang.scale.setScalar(2 + bangAge * 14);
                (bang.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - bangAge / 0.7);
                if (bangAge > 0.7) bang.visible = false;
            }
            probeGlow.scale.setScalar((2 + Math.sin(now / 120) * 0.25) * (film ? 0.55 : 1));
            renderer.render(scene, camera);
        };
        // start where the player left off
        open(first);
        // a challenge link opens its mission, with the friend's course
        if (sentCode) {
            if (sent) {
                pieces = sent.pieces;
                ownMine = false;
                const theirs = Math.max(1, Math.round(sent.flight.flight * 100));
                flyOwn();
                ownTheirs = theirs;
                // (the draft kept here stays the player's own)
                pieces = loadDraft();
                pushHud();
            } else setChallengeNote("That mission link is damaged, so it can't be flown.");
        } else if (code) setChallengeNote(linked ? openChallenge(linked) : "That challenge link is damaged.");
        raf = requestAnimationFrame(loop);

        return () => {
            window.clearTimeout(giveUp);
            window.clearTimeout(restGiveUp);
            cancelAnimationFrame(raf);
            pause.dispose();
            haloMat.dispose();
            ro.disconnect();
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("keyup", onKey);
            cv.removeEventListener("pointerdown", onDown);
            cv.removeEventListener("pointermove", onMove);
            cv.removeEventListener("pointerup", onUp);
            cv.removeEventListener("pointercancel", onUp);
            clearWorld();
            [trail, ghost, aimLine, hintLine, challengeLine].forEach(drop);
            scene.traverse((o) => {
                const m = o as THREE.Mesh;
                m.geometry?.dispose();
                (m.material as THREE.Material | undefined)?.dispose?.();
            });
            [trailMat, ghostMat, aimMat, hintMat, challengeMat, rockMat].forEach((m) => m.dispose());
            [planetGeo, airGeo, ...rockGeos].forEach((g) => g.dispose());
            [...maps.values(), ringTex, glowWarm, glowProbe, glowBang, photonRing, sky].forEach((x) => x.dispose());
            renderer.dispose();
            renderer.domElement.remove();
        };
    }, []);

    const isOwn = hud.level === OWN && !!own;
    const L = isOwn ? own.level : hud.level === DAILY && dailyLevel ? dailyLevel : LEVELS[Math.max(0, hud.level)];
    const isDaily = hud.level === DAILY;
    const filming = hud.phase === "film";
    const pick = draft.pieces[draft.picked];
    const place = placeOf(Math.max(0, hud.level));
    const [tab, setTab] = useState<SectionId>("solar");
    const reduce = useReducedMotion();
    // (the menu shows the section of the mission picked)
    useEffect(() => {
        if (hud.level >= 0) setTab(sectionOf(hud.level));
    }, [hud.level]);
    const tabMissions = inSection(tab);
    const tabStars = tabMissions.reduce((a, i) => a + hud.stars[i], 0);
    const lastInSection = place.n === place.of;
    // Send an own mission: the phone's share sheet, or the link copied
    const shareOwn = async () => {
        const r = hud.result;
        if (!own || !r?.shot) return;
        const ready = sendable(own.pieces, r.shot);
        // (a hair's-breadth arrival can miss once its shot is rounded for the link)
        if (!ready) {
            setShared("failed");
            window.setTimeout(() => setShared("idle"), 2500);
            return;
        }
        await send(`${window.location.origin}/arcade?game=assist&m=${ready.code}`, `I built a Gravity Assist mission, and reached ${r.body} in ${fmtTime(ready.cs)}. Can you do it faster?`, "A Gravity Assist mission");
        trackEvent("own_mission_shared");
    };
    const send = async (url: string, text: string, title: string) => {
        try {
            if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
                await navigator.share({ title, text, url });
                return;
            }
            await navigator.clipboard.writeText(`${text} ${url}`);
            setShared("copied");
        } catch (e) {
            // (a closed share sheet isn't a failure)
            if ((e as Error)?.name !== "AbortError") setShared("failed");
        }
        window.setTimeout(() => setShared("idle"), 2500);
    };
    // Share a winning shot as a challenge: the phone's share sheet, or the link copied
    const shareChallenge = async () => {
        const r = hud.result;
        if (!r?.shot || !r.flight) return;
        const code = encodeChallenge({ level: hud.level, day: isDaily ? today : undefined, ...r.shot });
        const url = `${window.location.origin}/arcade?game=assist&c=${code}`;
        const where = isDaily ? "today's sky" : `${sectionOf(hud.level) === "deep" ? "deep space" : "mission"} ${place.n}, ${L.name}`;
        const text = `I reached ${r.body} in ${fmtTime(r.flight)} on Gravity Assist (${where}). My course is in gold: can you beat my time?`;
        await send(url, text, "Gravity Assist challenge");
    };
    if (noGl) return <NoWebGL onExit={onExit} title="Gravity Assist" />;
    return (
        <div className="fixed inset-0 z-50 bg-black text-white">
            <div ref={mount} className={`absolute inset-0 transition-opacity duration-700 ${loaded && mapsIn ? "opacity-100" : "opacity-0"}`} aria-label="Gravity Assist: a 3D game" role="application" />
            {/* the pull's power, by the finger */}
            <div
                ref={pullRef}
                aria-hidden
                className="pointer-events-none absolute left-0 top-0 z-10 flex flex-col items-center rounded-xl border border-teal-300/40 bg-black/70 px-3 py-1.5 font-mono opacity-0 backdrop-blur transition-opacity duration-150 data-[full=1]:border-amber-300/60"
            >
                <span className="text-lg font-bold leading-none text-teal-200">55%</span>
                <span className="mt-0.5 text-[10px] uppercase tracking-[0.15em] text-neutral-400">km/s</span>
            </div>
            {(!loaded || !mapsIn) && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <p className="animate-pulse font-mono text-xs uppercase tracking-[0.3em] text-teal-300/80">Fuelling up…</p>
                </div>
            )}

            {/* the mission, and how it's going */}
            {hud.phase !== "menu" && hud.phase !== "edit" && !filming && (
                <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4 sm:p-6">
                    <div className="max-w-md">
                        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-violet-300/90">
                            {isOwn ? (own.mine ? "Your own mission" : "A friend's mission") : isDaily ? `Mission of the day · ${today}` : `${sectionOf(hud.level) === "deep" ? "Deep space · " : ""}Mission ${place.n} of ${place.of}`}
                        </p>
                        <p className="font-display mt-1 text-xl font-bold sm:text-2xl">{isOwn ? `To ${called(L.bodies[L.target])}` : L.name}</p>
                        <p className="mt-1 text-sm leading-snug text-neutral-300">{L.brief}</p>
                        {hud.challenge && isOwn && <p className="mt-1 text-xs leading-snug text-amber-300">They built this one and flew it in {fmtTime(hud.challenge)}. Beat their time.</p>}
                        {hud.challenge && !isOwn && (
                            <p className="mt-1 text-xs leading-snug text-amber-300">
                                Challenge: a friend reached {called(L.bodies[L.target])} in {fmtTime(hud.challenge)}. Their course is in gold. Beat their time. (Following it, this mission&apos;s best is two stars.)
                            </p>
                        )}
                        {challengeNote && (
                            <p className="mt-1 text-xs leading-snug text-rose-300">
                                {challengeNote}{" "}
                                <button type="button" className="pointer-events-auto underline" onClick={() => setChallengeNote(null)}>
                                    OK
                                </button>
                            </p>
                        )}
                        {hud.hint === "shown" && hud.phase === "aim" && (
                            <p className="mt-1 text-xs leading-snug text-amber-300">
                                Hint: aimed for you, the start of its course in gold. Tap anywhere (or Launch hint, or Space) to fly it; dragging aims your own way instead. {isOwn ? "" : "(With a hint, this mission's best is two stars.)"}
                            </p>
                        )}
                    </div>
                    <div className="shrink-0 text-right font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-400">
                        <p>
                            Launches <span className="text-white">{hud.launches}</span>
                        </p>
                        {!isOwn && <p className="mt-1">Par {L.par}</p>}
                        {(L.flyby ?? []).map((k, i) => (
                            <p key={k} className="mt-1">
                                Flyby {bareOf(L.bodies[k])} <span className={hud.passed[i] ? "text-emerald-300" : "text-amber-300"}>{hud.passed[i] ? "✓" : "○"}</span>
                            </p>
                        ))}
                        <p className="mt-2 text-sm tracking-normal text-white">{hud.speed.toFixed(1)} km/s</p>
                        {L.arrive && (
                            <p className="mt-1">
                                vs {bare(L.bodies[L.target].kind)}{" "}
                                <span className={hud.phase === "flying" && hud.against > L.arrive.under * KMS ? "text-rose-300" : "text-emerald-300"}>
                                    {hud.phase === "flying" ? hud.against.toFixed(1) : "–"}
                                </span>{" "}
                                / {(L.arrive.under * KMS).toFixed(1)}
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* reached the target too soon */}
            {hud.phase === "flying" && hud.warn > 0 && (
                <div key={hud.warn} className="pointer-events-none absolute inset-x-0 top-1/3 flex animate-[arcade-hit_2.8s_ease-in_forwards] justify-center px-4">
                    <p className="rounded-full border border-amber-300/40 bg-black/70 px-5 py-2 font-mono text-xs uppercase tracking-[0.2em] text-amber-200 backdrop-blur">
                        Fly past {listNames((L.flyby ?? []).filter((_, i) => !hud.passed[i]).map((k) => bareOf(L.bodies[k])))} first
                    </p>
                </div>
            )}

            <div className="absolute bottom-4 left-4 flex gap-2 sm:bottom-6 sm:left-6">
                <button type="button" onClick={onExit} className="rounded-full border border-white/15 bg-black/50 px-4 py-2 text-sm text-neutral-200 backdrop-blur hover:border-white/30 hover:text-white">
                    ← Arcade
                </button>
                {hud.phase === "flying" && <PauseButton onClick={() => pauser.current?.pause()} />}
                {hud.phase !== "menu" && !filming && (
                    <button type="button" onClick={() => api.current.menu()} className="rounded-full border border-white/15 bg-black/50 px-4 py-2 text-sm text-neutral-200 backdrop-blur hover:border-white/30 hover:text-white">
                        Missions
                    </button>
                )}
                {hud.phase === "aim" && isOwn && own.mine && (
                    <button type="button" onClick={() => maker.current.edit()} className="rounded-full border border-white/15 bg-black/50 px-4 py-2 text-sm text-neutral-200 backdrop-blur hover:border-white/30 hover:text-white">
                        Edit
                    </button>
                )}
                {hud.phase === "aim" && !isDaily && (
                    <button
                        type="button"
                        onClick={() => (hud.hint === "shown" ? api.current.launch() : api.current.hint())}
                        disabled={hud.hint === "searching"}
                        className="rounded-full border border-amber-300/30 bg-black/50 px-4 py-2 text-sm text-amber-200 backdrop-blur hover:border-amber-300/60 disabled:opacity-60"
                    >
                        {hud.hint === "searching" ? "Plotting…" : hud.hint === "shown" ? "Launch hint ▶" : hud.hint === "none" ? "No course from here" : "Hint"}
                    </button>
                )}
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
            </div>
            <PauseScreen pause={paused} onExit={onExit} onResume={() => pauser.current?.resume()} />
            {/* the film: bars top and bottom, and the probe's speed */}
            <div aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-[9vh] bg-black transition-transform duration-500 ${filming ? "translate-y-0" : "-translate-y-full"}`} />
            <div aria-hidden className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[9vh] bg-black transition-transform duration-500 ${filming ? "translate-y-0" : "translate-y-full"}`} />
            {filming && (
                <p className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex h-[9vh] items-center justify-between px-6 font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-400">
                    <span className="tabular-nums text-neutral-200">{hud.speed.toFixed(1)} km/s</span>
                    <span>Tap or any key to end</span>
                </p>
            )}

            {/* laying out a mission */}
            {hud.phase === "edit" && (
                <>
                    <div className="pointer-events-none absolute inset-x-0 top-0 p-4 sm:p-6">
                        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-violet-300/90">Your own mission</p>
                        <p className="font-display mt-1 text-xl font-bold sm:text-2xl">Lay it out</p>
                        <p className="mt-1 max-w-md text-sm leading-snug text-neutral-300">Drag things where you want them, Earth too. Tap one to change it. Fly it yourself, and then you can send it to a friend.</p>
                    </div>
                    <div className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center px-3 sm:bottom-20">
                        <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border border-violet-400/25 bg-black/75 p-3 backdrop-blur-md">
                            <div className="flex min-h-9 flex-wrap items-center gap-2 text-sm">
                                {pick ? (
                                    <>
                                        <span className="mr-1 font-semibold text-white">{pieceName(pick.kind)}</span>
                                        {canBeTarget(pick.kind) && (
                                            <Toggle on={!!pick.target} onClick={() => !pick.target && maker.current.set({ target: true })}>
                                                Target
                                            </Toggle>
                                        )}
                                        {canBeFlyby(pick.kind) && !pick.target && (
                                            <Toggle on={!!pick.flyby} onClick={() => maker.current.set({ flyby: !pick.flyby || undefined })}>
                                                Must fly past
                                            </Toggle>
                                        )}
                                        {canMove(draft.pieces, pick) && (
                                            <Toggle on={!!pick.moving} onClick={() => maker.current.set({ moving: !pick.moving || undefined })}>
                                                In orbit
                                            </Toggle>
                                        )}
                                        {draft.picked > 0 ? (
                                            <button type="button" onClick={() => maker.current.remove()} className="rounded-full border border-rose-300/30 px-3 py-1 text-rose-200 hover:border-rose-300/60">
                                                Remove
                                            </button>
                                        ) : (
                                            <span className="text-neutral-400">The probe leaves from here.</span>
                                        )}
                                    </>
                                ) : (
                                    <span className={draft.wrong ? "text-amber-200" : "text-neutral-400"}>{draft.wrong ?? "Ready to fly. Add more, or try it."}</span>
                                )}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5">
                                {PALETTE.map((p) => (
                                    <button
                                        key={p.kind}
                                        type="button"
                                        disabled={draft.pieces.length >= MAX_PIECES}
                                        onClick={() => maker.current.add(p.kind)}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-neutral-200 hover:border-white/40 disabled:opacity-40"
                                    >
                                        <span aria-hidden className="block h-2.5 w-2.5 rounded-full" style={p.kind === "blackhole" ? { background: "#000", boxShadow: "0 0 0 1.5px #fb923c" } : { background: p.colour }} />
                                        {p.name}
                                    </button>
                                ))}
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-2">
                                <button type="button" onClick={() => maker.current.reset()} className="text-xs text-neutral-400 hover:text-neutral-200">
                                    Clear it
                                </button>
                                <span className="font-mono text-[11px] text-neutral-500">
                                    {draft.pieces.length}/{MAX_PIECES}
                                </span>
                                <button type="button" disabled={!!draft.wrong} onClick={() => maker.current.fly()} className="rounded-full bg-violet-400 px-5 py-2 text-sm font-semibold text-neutral-950 hover:bg-violet-300 disabled:opacity-40">
                                    Fly it
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}
            {(hud.phase === "aim" || hud.phase === "flying") && (
                <p className="pointer-events-none absolute bottom-16 right-4 text-right font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-500 sm:bottom-5 sm:right-6">
                    {hud.phase === "aim" ? (
                        <>
                            <span className="hidden sm:inline">Drag back to aim, let go to launch · or arrows and Space</span>
                            <span className="sm:hidden">Drag back, let go</span>
                            <span className="ml-3 text-teal-300">{Math.round(hud.power * 100)}%</span>
                        </>
                    ) : (
                        <>
                            <span className="hidden sm:inline">Hold Space or press to speed up · P pause · R to try again</span>
                            <span className="sm:hidden">Hold to speed up</span>
                        </>
                    )}
                </p>
            )}

            {/* the missions */}
            {hud.phase === "menu" && loaded && (
                <div className="pointer-events-none absolute inset-0 flex items-end justify-center overflow-y-auto p-4 pb-20 sm:items-center sm:p-6">
                    <div className="pointer-events-auto max-h-[calc(100dvh-6rem)] w-full max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-violet-400/25 bg-black/65 p-5 backdrop-blur-md sm:p-6">
                        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-violet-300/90">Crew arcade · 01</p>
                        <h1 className="font-display mt-2 text-3xl font-bold">Gravity Assist</h1>
                        <p className="mt-2 text-sm leading-relaxed text-neutral-300">
                            Send a probe from Earth to another world, bending its path round the planets on the way. Drag back to aim, and let go to launch. A planet on the move can fling you on faster.
                        </p>
                        {challengeNote && (
                            <p className="mt-3 rounded-lg border border-rose-300/30 bg-rose-400/10 px-3 py-2 text-xs leading-snug text-rose-200">
                                {challengeNote}
                            </p>
                        )}
                        {/* today's sky, above the numbered missions */}
                        <div className="mt-4 grid gap-2 sm:grid-cols-[3fr_2fr]">
                        <button
                            type="button"
                            onClick={playDaily}
                            disabled={dailyState === "loading"}
                            className="block w-full rounded-xl border border-teal-300/40 bg-teal-400/[0.08] px-4 py-3 text-left transition-colors hover:border-teal-300/70 disabled:opacity-70"
                        >
                            <span className="block font-mono text-[10px] uppercase tracking-[0.25em] text-teal-300">Mission of the day · {today}</span>
                            <span className="mt-0.5 block text-base font-semibold text-white">{dailyState === "loading" ? "Charting today's sky…" : "Today's sky"}</span>
                            <span className="mt-0.5 block text-xs leading-snug text-neutral-400">
                                The planets where they really are today, the same for everyone, with a leaderboard for the fastest arrival.
                                {bestToday ? <span className="text-amber-300"> Your best today {fmtTime(bestToday)}.</span> : null}
                            </span>
                        </button>
                        <button type="button" onClick={() => maker.current.edit()} className="block w-full rounded-xl border border-violet-300/30 bg-violet-400/[0.06] px-4 py-3 text-left transition-colors hover:border-violet-300/70">
                            <span className="block text-base font-semibold text-white">Build your own</span>
                            <span className="mt-0.5 block text-xs leading-snug text-neutral-400">Place the planets, fly your mission, then send it to a friend to beat.</span>
                        </button>
                        </div>
                        {/* the two sections */}
                        <div role="tablist" aria-label="Sections" className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1">
                            {SECTIONS.map((sec) => (
                                <button
                                    key={sec.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={tab === sec.id}
                                    onClick={() => {
                                        setTab(sec.id);
                                        // and pick its next mission to fly
                                        const list = inSection(sec.id);
                                        if (sectionOf(hud.level) !== sec.id) api.current.open(list.find((i) => hud.stars[i] === 0 && unlocked(hud.stars, i)) ?? list[0]);
                                    }}
                                    className={`relative isolate rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${tab === sec.id ? "text-neutral-950" : "text-neutral-300 hover:text-white"}`}
                                >
                                    {/* the violet pill glides to the chosen tab (a "lead" spring) */}
                                    {tab === sec.id && <motion.span layoutId="assist-section-pill" aria-hidden className="absolute inset-0 -z-10 rounded-full bg-violet-400" transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 620, damping: 36 }} />}
                                    {sec.title} <span className={tab === sec.id ? "text-neutral-800" : "text-neutral-500"}>· {inSection(sec.id).length}</span>
                                </button>
                            ))}
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {tabMissions.map((i, k) => {
                                const l = LEVELS[i];
                                const open = unlocked(hud.stars, i);
                                return (
                                    <button
                                        key={l.name}
                                        type="button"
                                        disabled={!open}
                                        onClick={() => api.current.open(i)}
                                        className={`rounded-xl border px-3 py-1.5 text-left transition-colors ${
                                            i === hud.level ? "border-violet-300/70 bg-violet-400/10" : "border-white/10 hover:border-white/25"
                                        } ${open ? "" : "cursor-not-allowed opacity-40"}`}
                                    >
                                        <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-500">{k + 1}</span>
                                        <span className="block truncate text-sm text-white">{l.name}</span>
                                        <span className="block text-xs tracking-widest text-amber-300" aria-label={`${hud.stars[i]} of 3 stars`}>
                                            {"★".repeat(hud.stars[i])}
                                            <span className="text-white/15">{"★".repeat(3 - hud.stars[i])}</span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="mt-5 flex items-center justify-between">
                            <button type="button" onClick={() => api.current.begin()} className="rounded-full bg-violet-400 px-6 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-violet-300">
                                {sectionOf(hud.level) === "deep" ? "Deep space " : "Mission "}
                                {place.n}: {L.name}
                            </button>
                            <span className="font-mono text-xs text-neutral-400">
                                ★ {tabStars}/{tabMissions.length * 3}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* how it went */}
            {hud.phase === "done" && hud.result && (
                <div className="pointer-events-none absolute inset-0 flex items-end justify-center p-4 pb-20 sm:items-center sm:p-6">
                    <div className="pointer-events-auto max-h-[calc(100dvh-6rem)] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-violet-400/25 bg-black/65 p-6 text-center backdrop-blur-md">
                        {hud.result.kind === "arrived" ? (
                            <>
                                <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-emerald-300">Arrived</p>
                                <h2 className="font-display mt-2 text-3xl font-bold">You made it to {hud.result.body}</h2>
                                {(isDaily || isOwn) && hud.result.time ? (
                                    <p className="mt-2 font-display text-3xl font-bold text-amber-300">{fmtTime(hud.result.time)}</p>
                                ) : (
                                    <p className="mt-2 text-2xl tracking-widest text-amber-300">
                                        {"★".repeat(hud.result.stars ?? 1)}
                                        <span className="text-white/15">{"★".repeat(3 - (hud.result.stars ?? 1))}</span>
                                    </p>
                                )}
                                <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-400">
                                    {isDaily || isOwn ? "flight time" : `${hud.launches} ${hud.launches === 1 ? "launch" : "launches"} · par ${L.par}`} · top speed {hud.result.top?.toFixed(1)} km/s
                                </p>
                                {hud.result.challenge && (
                                    <p className={`mt-2 text-sm font-semibold ${hud.result.challenge.beat ? "text-emerald-300" : "text-amber-300"}`}>
                                        {hud.result.challenge.beat
                                            ? `You beat your friend: ${fmtTime(hud.result.flight ?? 0)} against their ${fmtTime(hud.result.challenge.theirs)}!`
                                            : `Their ${fmtTime(hud.result.challenge.theirs)} still stands (you took ${fmtTime(hud.result.flight ?? 0)}).`}
                                    </p>
                                )}
                                {L.fact && <p className="mt-3 text-sm leading-relaxed text-neutral-300">{L.fact}</p>}
                                <button type="button" onClick={() => maker.current.film()} className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-1.5 text-sm text-neutral-200 hover:border-white/40">
                                    <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor">
                                        <path d="M4 2.5v11l9-5.5z" />
                                    </svg>
                                    Watch the replay
                                </button>
                                {!isDaily && !isOwn && hud.result.flight && hud.result.shot && (
                                    <Board game="assist-mission" mission={hud.level} score={hud.result.flight} shot={hud.result.shot} lower format={fmtTime} title="Fastest on this mission" />
                                )}
                                {isDaily && hud.result.time && hud.result.shot && (
                                    <Board game="assist-daily" day={today} score={hud.result.time} shot={hud.result.shot} lower format={fmtTime} title="Today's fastest" />
                                )}
                                {(!isOwn || own.mine) && (
                                <button
                                    type="button"
                                    onClick={isOwn ? shareOwn : shareChallenge}
                                    className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 px-4 py-1.5 text-sm text-amber-200 hover:border-amber-300/70"
                                >
                                    <SwapText id={shared} className="inline-flex items-center gap-1.5">
                                        {shared === "copied" ? (
                                            <>
                                                <PopCheck className="h-4 w-4" /> Link copied: send it to a friend
                                            </>
                                        ) : shared === "failed" ? (
                                            "Couldn't share that"
                                        ) : isOwn ? (
                                            "Send this mission to a friend"
                                        ) : (
                                            `Challenge a friend to beat ${fmtTime(hud.result.flight ?? 0)}`
                                        )}
                                    </SwapText>
                                </button>
                                )}
                                <div className="mt-4 flex flex-wrap justify-center gap-2 whitespace-nowrap">
                                    <button type="button" onClick={() => api.current.retry()} className="rounded-full border border-white/20 px-5 py-2.5 text-sm text-neutral-200 hover:border-white/40">
                                        Fly it again
                                    </button>
                                    {isOwn && own.mine && (
                                        <button type="button" onClick={() => maker.current.edit()} className="rounded-full border border-white/20 px-5 py-2.5 text-sm text-neutral-200 hover:border-white/40">
                                            Change it
                                        </button>
                                    )}
                                    {isOwn && !own.mine ? (
                                        <button type="button" onClick={() => maker.current.edit()} className="rounded-full bg-violet-400 px-6 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-violet-300">
                                            Build your own
                                        </button>
                                    ) : !lastInSection && !isDaily && !isOwn ? (
                                        <button type="button" onClick={() => api.current.next()} className="rounded-full bg-violet-400 px-6 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-violet-300">
                                            Next mission
                                        </button>
                                    ) : (
                                        <button type="button" onClick={() => api.current.menu()} className="rounded-full bg-violet-400 px-6 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-violet-300">
                                            All missions
                                        </button>
                                    )}
                                </div>
                            </>
                        ) : (
                            <>
                                <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-rose-300">Signal lost</p>
                                <h2 className="font-display mt-2 text-2xl font-bold">
                                    {hud.result.tooFast && L.arrive
                                        ? L.arrive.as === "land"
                                            ? `${L.arrive.craft} came down too fast`
                                            : `${L.arrive.craft} was too fast for ${called(L.bodies[L.target])} to catch`
                                        : hud.result.kind === "crashed"
                                          ? `The probe hit ${hud.result.body}`
                                          : "The probe drifted off into deep space"}
                                </h2>
                                {hud.result.tooFast && L.arrive && (
                                    <p className="mt-2 text-sm text-amber-200">
                                        It came in at {hud.result.tooFast.toFixed(1)} km/s against {called(L.bodies[L.target])}: it needs to be under {(L.arrive.under * KMS).toFixed(1)}. Launch
                                        gentler, and let gravity do the work.
                                    </p>
                                )}
                                {hud.result.rings && <p className="mt-2 text-sm text-amber-200">Saturn&apos;s rings are ice and rock: go round them, not through.</p>}
                                {hud.result.skipped && (
                                    <p className="mt-2 text-sm text-amber-200">
                                        It reached {called(L.bodies[L.target])}, but this mission needs a flyby of {hud.result.skipped} first: pass through the amber ring.
                                    </p>
                                )}
                                <p className="mt-2 text-sm text-neutral-400">Your last path stays on the map, faintly.</p>
                                <button type="button" onClick={() => api.current.retry()} className="mt-5 rounded-full bg-violet-400 px-6 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-violet-300">
                                    Try again
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

/** A switch in the mission builder. */
function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <button type="button" aria-pressed={on} onClick={onClick} className={`rounded-full border px-3 py-1 transition-colors ${on ? "border-violet-300 bg-violet-400/20 text-violet-100" : "border-white/15 text-neutral-300 hover:border-white/40"}`}>
            {children}
        </button>
    );
}
