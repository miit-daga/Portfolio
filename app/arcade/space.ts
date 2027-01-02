import * as THREE from "three";
import { makeQuality } from "./quality";
import { reportError } from "@/lib/report-error";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// What both arcade games share: the real sky, and the tools for making
// things look real. The imagery is NASA's, in the public domain: the sky is the
// Scientific Visualization Studio's Deep Star Maps 2020 (Gaia, Hipparcos and
// Tycho-2 stars, with the Milky Way), the Earth is Blue Marble Next
// Generation with its clouds, and the city lights are Black Marble 2016.

const ASSET = "/arcade/";

// ---- pictures, without a hitch -----------------------------------------------
// A big picture's first use used to stop the game for a moment: the browser
// unpacked it and sent all 30 MB (or 130) to the graphics card in one frame,
// just as the Earth, say, came into view. Here each is unpacked off the main
// thread, then sent a strip at a time, a few milliseconds a frame, and only
// then counts as loaded. (While a loading screen is up, nobody's playing, so
// it goes as fast as it can: rush.)
type Job = { step: () => boolean };
type Feeder = { jobs: Job[]; on: boolean; rush: boolean; again: Set<() => void> };
const feeders = new WeakMap<THREE.WebGLRenderer, Feeder>();
const CALM_MS = 3.5;
const RUSH_MS = 40;
const STRIP = 3 * 1024 * 1024; // bytes sent at a time

function feederOf(renderer: THREE.WebGLRenderer) {
    let f = feeders.get(renderer);
    if (!f) {
        f = { jobs: [], on: false, rush: false, again: new Set() };
        feeders.set(renderer, f);
        // (the card can lose everything it was sent, on a phone left in the
        // background: then it's all fetched and sent again)
        const mine = f;
        renderer.domElement.addEventListener("webglcontextrestored", () => mine.again.forEach((go) => go()));
    }
    return f;
}
function feed(f: Feeder, job: Job) {
    f.jobs.push(job);
    if (f.on) return;
    f.on = true;
    const tick = () => {
        const until = performance.now() + (f.rush ? RUSH_MS : CALM_MS);
        while (f.jobs.length && performance.now() < until) if (f.jobs[0].step()) f.jobs.shift();
        if (f.jobs.length) wait();
        else f.on = false;
    };
    // (a hidden tab gets no frames)
    const wait = () => (document.hidden ? window.setTimeout(tick, 60) : requestAnimationFrame(tick));
    wait();
}
/** Whether a loading screen is up: pictures go to the card as fast as they can. */
export function rush(renderer: THREE.WebGLRenderer, on: boolean) {
    feederOf(renderer).rush = on;
}

// Whether the browser can unpack a picture the way it's needed, away from the
// page (older Safari and Firefox can't flip one as they do, so there it's done
// as before)
let unpacks: boolean | undefined;
function canUnpack() {
    if (unpacks !== undefined) return unpacks;
    const ua = navigator.userAgent;
    const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(ua) || /iPad|iPhone|iPod/.test(ua);
    const version = Number((/Version\/(\d+)/.exec(ua) ?? /OS (\d+)_/.exec(ua))?.[1] ?? 0);
    const firefox = Number(/Firefox\/(\d+)/.exec(ua)?.[1] ?? 999);
    unpacks = typeof createImageBitmap === "function" && !(safari && version < 17) && firefox >= 98;
    return unpacks;
}

// A renderer whose pictures are to wait (the ISRO page's, until its globe has its own):
// what's built with it is built as ever, and only the fetching holds off
const onHold = new WeakMap<THREE.WebGLRenderer, Promise<void>>();
export function holdPictures(renderer: THREE.WebGLRenderer, until: Promise<void>) {
    onHold.set(renderer, until);
    until.then(() => onHold.delete(renderer));
}
export const isOnHold = (renderer: THREE.WebGLRenderer) => onHold.has(renderer);
/** Runs `go` now, or once this renderer's pictures are let go. */
export function whenLet(renderer: THREE.WebGLRenderer, go: () => void) {
    const until = onHold.get(renderer);
    if (until) until.then(go);
    else go();
}

/** Fetches a picture into a texture: unpacked off the main thread, sent in strips; `done` once it's all there (or has failed). */
function stream(renderer: THREE.WebGLRenderer, t: THREE.Texture, file: string, done: (ok: boolean) => void, whole = false) {
    const f = feederOf(renderer);
    let gone = false;
    const off = () => {
        gone = true;
        f.again.delete(go);
    };
    t.addEventListener("dispose", off);
    const go = () => {
        fetch(ASSET + file)
            .then((r) => {
                if (!r.ok) throw new Error(`${r.status}`);
                return r.blob();
            })
            .then((b) => createImageBitmap(b, { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" }))
            .then((bitmap) => {
                if (gone) return bitmap.close();
                t.flipY = false; // (it's flipped already)
                f.again.add(go);
                // (sent again, after the card lost it: as a new source, so that
                // it's given its room there afresh)
                if (t.image) t.source = new THREE.Source(null);
                if (whole) {
                    // (for a background: three.js makes its own copy of it, at once and in one go)
                    t.image = bitmap;
                    t.onUpdate = () => {
                        t.onUpdate = null;
                        bitmap.close();
                    };
                    t.needsUpdate = true;
                    done(true);
                    return;
                }
                const mips = t.generateMipmaps;
                const rows = Math.max(16, Math.floor(STRIP / (bitmap.width * 4)));
                const from = new THREE.Texture(bitmap);
                from.flipY = false;
                const box = new THREE.Box2();
                const at = new THREE.Vector2();
                let y = -1;
                feed(f, {
                    step() {
                        if (gone) {
                            bitmap.close();
                            return true;
                        }
                        if (y < 0) {
                            // its place on the card, empty
                            t.image = bitmap;
                            t.source.dataReady = false;
                            t.needsUpdate = true;
                            // (with room for its smaller copies, but none made
                            // yet: they'd be made of nothing, and again at the end)
                            if (mips) {
                                const size = { width: bitmap.width, height: bitmap.height } as THREE.CompressedTextureMipmap;
                                t.mipmaps = Array.from({ length: Math.floor(Math.log2(Math.max(bitmap.width, bitmap.height))) + 1 }, () => size);
                            }
                            renderer.initTexture(t);
                            t.mipmaps = [];
                            t.generateMipmaps = mips;
                            t.source.dataReady = true;
                            y = 0;
                            return false;
                        }
                        const to = Math.min(bitmap.height, y + rows);
                        const last = to === bitmap.height;
                        box.min.set(0, y);
                        box.max.set(bitmap.width, to);
                        t.generateMipmaps = mips && last;
                        renderer.copyTextureToTexture(from, t, box, at.set(0, y));
                        t.generateMipmaps = mips;
                        y = to;
                        if (!last) return false;
                        // all there: the unpacked copy goes
                        bitmap.close();
                        done(true);
                        return true;
                    },
                });
            })
            .catch(() => !gone && done(false));
    };
    whenLet(renderer, () => !gone && go());
}

/**
 * A game's renderer, on the page, and the loading manager its first pictures
 * go through: `onIn` once they're in, or it has been long enough. Null where
 * there are no 3D graphics in this browser.
 */
export function gameStage(el: HTMLElement, game: "run" | "flight" | "assist" | "stack", antialias: boolean, onIn: (renderer: THREE.WebGLRenderer, manager: THREE.LoadingManager) => void) {
    let renderer: THREE.WebGLRenderer;
    try {
        renderer = new THREE.WebGLRenderer({ antialias, powerPreference: "high-performance" });
    } catch (e) {
        reportError(game, "no-webgl", e);
        return null;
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
    let ready = false;
    const manager = new THREE.LoadingManager(() => {
        ready = true;
        onIn(renderer, manager);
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
        if (!ready) reportError(game, "stuck-loading", `still loading: ${[...waiting].join(", ") || "?"}`);
        onIn(renderer, manager);
    }, 12_000);
    return { renderer, manager, cancel: () => window.clearTimeout(giveUp) };
}

/** A game's sky: the real one and its stars, turned as asked, and the frame-rate watcher that keeps the stars' size. */
export function spaceSky(renderer: THREE.WebGLRenderer, loader: THREE.TextureLoader, manager: THREE.LoadingManager, scene: THREE.Scene, intensity: number, turn: [number, number, number], starRadius: number) {
    const sky = skyTexture(renderer, loader);
    scene.background = sky;
    scene.backgroundIntensity = intensity;
    scene.backgroundRotation.set(...turn);
    const stars = starPoints(starRadius, manager);
    alignStars(stars, scene.backgroundRotation);
    const { uScale } = (stars.material as THREE.ShaderMaterial).uniforms;
    uScale.value = renderer.getPixelRatio();
    scene.add(stars);
    const quality = makeQuality(renderer, (ratio) => (uScale.value = ratio));
    return { sky, stars, quality };
}

/**
 * Builds the shaders of everything in a scene before it's seen (what's hidden
 * too), without holding up the page, so nothing waits for its own the first
 * time it appears. `extra` is for things not in the scene yet.
 */
export function warm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, extra?: THREE.Object3D) {
    // (started, not waited for: compileAsync's own waiting fails if something is
    // taken away meanwhile, as a mission's worlds are when another is opened)
    renderer.compile(extra ?? scene, camera, extra ? scene : null);
}

/** A texture from public/arcade, as sharp as the GPU allows at a slant. (`whole`: for a background.) */
export function loadTexture(renderer: THREE.WebGLRenderer, loader: THREE.TextureLoader, file: string, colour = true, whole = false) {
    const t = canUnpack() ? new THREE.Texture() : loader.load(ASSET + file);
    t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (canUnpack()) {
        const url = ASSET + file;
        const m = loader.manager;
        let counted = false;
        m.itemStart(url);
        stream(
            renderer,
            t,
            file,
            (ok) => {
                if (counted) return;
                counted = true;
                if (!ok) m.itemError(url);
                m.itemEnd(url);
            },
            whole,
        );
    }
    return t;
}

/** The same, but fetched only when `load` is called; `done` runs once it's in (or has failed). */
export function laterTexture(renderer: THREE.WebGLRenderer, file: string) {
    const texture = new THREE.Texture();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const load = (done: () => void) => {
        if (canUnpack()) return stream(renderer, texture, file, done);
        new THREE.ImageLoader().load(
            ASSET + file,
            (img) => {
                texture.image = img;
                texture.needsUpdate = true;
                done();
            },
            undefined,
            done,
        );
    };
    return { texture, load };
}

/**
 * Whether this screen gets the sharper pictures: a desktop (fine pointer, a
 * wide screen) whose GPU takes 16K textures and which has the memory for
 * them, not asking to save data. Phones and small laptops keep the standard
 * set; an 8K picture is 130 MB or more of graphics memory, and running out of
 * it loses the WebGL context.
 */
let sharp: boolean | undefined;
function sharpScreen(renderer: THREE.WebGLRenderer) {
    if (sharp !== undefined) return sharp;
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    sharp =
        window.matchMedia("(pointer: fine)").matches &&
        Math.max(window.screen.width, window.screen.height) >= 1280 &&
        renderer.capabilities.maxTextureSize >= 16384 &&
        (nav.deviceMemory ?? 8) >= 8 &&
        !nav.connection?.saveData;
    return sharp;
}

// The sharper pictures each game has asked for, held back until its loading
// set is in: they're several times its size, and would slow it down
const held = new WeakMap<THREE.LoadingManager, (() => void)[]>();

/** The loading set is in (or it's been long enough): fetch the sharper pictures. */
export function startSharpening(manager: THREE.LoadingManager, renderer: THREE.WebGLRenderer) {
    rush(renderer, false);
    const waiting = held.get(manager);
    held.delete(manager);
    waiting?.forEach((go) => go());
}

/** Where a shader keeps a texture. */
type Slot = { value: THREE.Texture };

/**
 * On a sharpScreen, fetch a higher-resolution copy of a picture in the
 * background and put it in the first one's place once it's all on the card. It
 * stays off the loading manager: the game starts on the standard picture and
 * never waits for this one, which isn't fetched until startSharpening.
 */
export function sharpen(renderer: THREE.WebGLRenderer, manager: THREE.LoadingManager, slot: Slot, file: string, grey = false) {
    if (!sharpScreen(renderer)) return;
    held.set(manager, [...(held.get(manager) ?? []), () => fetchSharper(renderer, slot, file, grey)]);
}

/** The swap itself, at once and on any screen; `done` runs when it's in place. */
export function fetchSharper(renderer: THREE.WebGLRenderer, slot: Slot, file: string, grey = false, done?: () => void) {
    if (!canUnpack()) return; // the standard picture is still there
    const was = slot.value;
    const t = new THREE.Texture();
    t.colorSpace = was.colorSpace;
    t.anisotropy = was.anisotropy;
    t.wrapS = was.wrapS;
    t.wrapT = was.wrapT;
    // A greyscale picture read only for its red channel (the clouds) is kept as
    // one channel, a quarter of the memory
    if (grey) t.format = THREE.RedFormat;
    // (the game closed meanwhile: this one goes with the other)
    const drop = () => t.dispose();
    was.addEventListener("dispose", drop);
    stream(renderer, t, file, (ok) => {
        if (slot.value === t) return;
        was.removeEventListener("dispose", drop);
        if (!ok) return t.dispose();
        slot.value = t;
        was.dispose();
        done?.();
    });
}

// The worlds that Gravity Assist and the tour past them (worlds.ts) both draw:
// each one's map, and the colour and strength of its air at the rim
export const PLANET_MAPS = {
    moon: "planet-moon.webp",
    mars: "planet-mars.jpg",
    jupiter: "planet-jupiter.jpg",
    saturn: "planet-saturn.jpg",
    uranus: "planet-uranus.jpg",
    neptune: "planet-neptune.jpg",
};
export const PLANET_AIR: Record<"mars" | "jupiter" | "saturn" | "uranus" | "neptune", [number, number, number, number]> = {
    mars: [1, 0.65, 0.45, 0.35],
    jupiter: [0.95, 0.85, 0.7, 0.35],
    saturn: [0.95, 0.88, 0.7, 0.3],
    uranus: [0.6, 0.9, 1, 0.7],
    neptune: [0.4, 0.7, 1, 0.9],
};

/** The whole sky, for scene.background: stars and the Milky Way. */
function skyTexture(renderer: THREE.WebGLRenderer, loader: THREE.TextureLoader) {
    const t = loadTexture(renderer, loader, "sky.webp", true, true);
    t.mapping = THREE.EquirectangularReflectionMapping;
    // (no sharper copy: three.js draws a background from a cube it makes of the
    // first picture, once, so one swapped in later was fetched and never seen)
    return t;
}

/**
 * The 7,000 brightest stars of the same map, drawn again as points so they
 * stay pin-sharp at any screen size (the sky picture alone softens them). Each
 * star is 8 bytes in stars.bin: its pixel on the 8192 x 4096 map (x and y,
 * two bytes each), its brightness, and its colour.
 */
export function starPoints(radius: number, manager: THREE.LoadingManager) {
    const geo = new THREE.BufferGeometry();
    const mat = new THREE.ShaderMaterial({
        uniforms: { uScale: { value: 1 }, uBright: { value: 1 } },
        vertexShader: /* glsl */ `
            attribute float mag;
            attribute vec3 tint;
            uniform float uScale;
            varying float vMag;
            varying vec3 vTint;
            void main() {
                vMag = mag;
                vTint = tint;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = (1.5 + mag * mag * 3.5) * uScale;
            }`,
        fragmentShader: /* glsl */ `
            uniform float uBright;
            varying float vMag;
            varying vec3 vTint;
            void main() {
                vec2 p = gl_PointCoord - 0.5;
                float a = exp(-dot(p, p) * 22.0);
                if (a < 0.02) discard;
                gl_FragColor = vec4(vTint * (0.25 + vMag * vMag * 1.3) * uBright * a, 1.0);
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = -1;
    const url = ASSET + "stars.bin";
    manager.itemStart(url);
    fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
        .then((buf) => {
            const b = new Uint8Array(buf);
            const n = Math.floor(b.length / 8);
            const pos = new Float32Array(n * 3);
            const mag = new Float32Array(n);
            const tint = new Float32Array(n * 3);
            for (let i = 0; i < n; i++) {
                const o = i * 8;
                // the same direction three.js reads the sky picture from
                const u = (b[o] + b[o + 1] * 256 + 0.5) / 8192;
                const v = 1 - (b[o + 2] + b[o + 3] * 256 + 0.5) / 4096;
                const lon = (u - 0.5) * Math.PI * 2;
                const lat = (v - 0.5) * Math.PI;
                pos[i * 3] = Math.cos(lat) * Math.cos(lon) * radius;
                pos[i * 3 + 1] = Math.sin(lat) * radius;
                pos[i * 3 + 2] = Math.cos(lat) * Math.sin(lon) * radius;
                mag[i] = b[o + 4] / 255;
                tint[i * 3] = b[o + 5] / 255;
                tint[i * 3 + 1] = b[o + 6] / 255;
                tint[i * 3 + 2] = b[o + 7] / 255;
            }
            geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
            geo.setAttribute("mag", new THREE.BufferAttribute(mag, 1));
            geo.setAttribute("tint", new THREE.BufferAttribute(tint, 3));
        })
        .catch(() => {})
        .finally(() => manager.itemEnd(url));
    return points;
}

/**
 * Turns the star points to match scene.background under a rotation: three.js
 * turns the background by the opposite angles, so the points follow suit.
 */
export function alignStars(points: THREE.Points, rotation: THREE.Euler) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-rotation.x, -rotation.y, -rotation.z, rotation.order));
    points.quaternion.setFromRotationMatrix(m.invert());
}

/**
 * What shiny things reflect in space: black, but for the sun, a faint glow of
 * starlight all round and, if there is one nearby, a planet's lit face in its
 * direction (`cos` is the cosine of its angular radius). Returns the map for
 * scene.environment, and a function to free it.
 */
export function spaceEnvironment(renderer: THREE.WebGLRenderer, sun: THREE.Vector3, planet?: { dir: THREE.Vector3; colour: THREE.Color; cos: number }) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const scene = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 32, 16);
    const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
            uSun: { value: sun.clone().normalize() },
            uPlanet: { value: planet ? planet.dir.clone().normalize() : new THREE.Vector3(0, -1, 0) },
            uColour: { value: planet ? planet.colour : new THREE.Color(0) },
            uCos: { value: planet ? planet.cos : 2 },
        },
        vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: /* glsl */ `
            uniform vec3 uSun;
            uniform vec3 uPlanet;
            uniform vec3 uColour;
            uniform float uCos;
            varying vec3 vD;
            void main() {
                vec3 d = normalize(vD);
                float p = smoothstep(uCos - 0.08, uCos, dot(d, uPlanet));
                float s = pow(max(dot(d, uSun), 0.0), 900.0);
                gl_FragColor = vec4(vec3(0.03) + uColour * p + vec3(40.0) * s, 1.0);
            }`,
    });
    scene.add(new THREE.Mesh(geo, mat));
    const target = pmrem.fromScene(scene, 0.02);
    geo.dispose();
    mat.dispose();
    pmrem.dispose();
    return { texture: target.texture, dispose: () => target.dispose() };
}

/** A soft round glow, for engines and sparkles. */
export function glowTexture(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)") {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.25, inner.replace(/[\d.]+\)$/, "0.45)"));
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

// (the day's seed lives in seed.ts, shared with the server)
export { todayKey } from "./seed";

// ---- noise ------------------------------------------------------------------

/** 3D value noise for a shader: a hash and the noise made of it, under these names. */
export const noiseGlsl = (hash: string, noise: string) => `
    float ${hash}(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float ${noise}(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(${hash}(i), ${hash}(i + vec3(1, 0, 0)), f.x), mix(${hash}(i + vec3(0, 1, 0)), ${hash}(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(${hash}(i + vec3(0, 0, 1)), ${hash}(i + vec3(1, 0, 1)), f.x), mix(${hash}(i + vec3(0, 1, 1)), ${hash}(i + vec3(1, 1, 1)), f.x), f.y), f.z);
    }`;

/**
 * Ken Perlin's improved gradient noise, seeded. `period` makes it repeat
 * every so many units along x and y, for textures that tile.
 */
export function perlin(seed: number) {
    const p = new Uint8Array(512);
    const base = Array.from({ length: 256 }, (_, i) => i);
    let s = seed || 1;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 255; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [base[i], base[j]] = [base[j], base[i]];
    }
    for (let i = 0; i < 512; i++) p[i] = base[i & 255];
    const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a: number, b: number, t: number) => a + t * (b - a);
    const grad = (h: number, x: number, y: number, z: number) => {
        const k = h & 15;
        const u = k < 8 ? x : y;
        const v = k < 4 ? y : k === 12 || k === 14 ? x : z;
        return ((k & 1) === 0 ? u : -u) + ((k & 2) === 0 ? v : -v);
    };
    return (x: number, y: number, z = 0, period = 256) => {
        const xf = Math.floor(x);
        const yf = Math.floor(y);
        const zf = Math.floor(z);
        const X = ((xf % period) + period) % period;
        const Y = ((yf % period) + period) % period;
        const X1 = (X + 1) % period;
        const Y1 = (Y + 1) % period;
        const Z = zf & 255;
        x -= xf;
        y -= yf;
        z -= zf;
        const u = fade(x);
        const v = fade(y);
        const w = fade(z);
        const A = p[X] + Y, AA = p[A] + Z, AB = p[p[X] + Y1] + Z;
        const B = p[X1] + Y, BA = p[B] + Z, BB = p[p[X1] + Y1] + Z;
        return lerp(
            lerp(lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u), lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
            lerp(lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u), lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u), v),
            w,
        );
    };
}

/** Layers of noise, each finer and fainter, for rough natural surfaces. */
export function fbm(noise: ReturnType<typeof perlin>, x: number, y: number, z: number, octaves: number, period = 256) {
    let sum = 0;
    let amp = 0.5;
    let f = 1;
    for (let i = 0; i < octaves; i++) {
        sum += amp * noise(x * f, y * f, z * f, period * f);
        amp *= 0.5;
        f *= 2;
    }
    return sum;
}

/** A normal map from a square height field that tiles (heights 0 to 1). */
export function normalMap(height: Float32Array, size: number, strength: number) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d")!;
    const img = g.createImageData(size, size);
    const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
            const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
            const l = Math.hypot(dx, dy, 1);
            const o = (y * size + x) * 4;
            img.data[o] = ((dx / l) * 0.5 + 0.5) * 255;
            img.data[o + 1] = ((dy / l) * 0.5 + 0.5) * 255;
            img.data[o + 2] = ((1 / l) * 0.5 + 0.5) * 255;
            img.data[o + 3] = 255;
        }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    return t;
}

// ---- rocks -----------------------------------------------------------------

// A rock: a finely divided sphere, pushed out and in by layers of noise into
// a lumpy potato, stretched a little, and pocked with craters (each a bowl
// with a raised rim). Its colour varies across it, darker in the craters.
// Three kinds, as asteroids come: dark carbon grey, stony brown, and grey.
const ROCK_TONES = [
    [0.19, 0.18, 0.17],
    [0.34, 0.3, 0.26],
    [0.29, 0.285, 0.28],
];
export function rockGeometry(seed: number) {
    const noise = perlin(seed);
    let s = seed;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const unit = () => {
        const z = rand() * 2 - 1;
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(1 - z * z);
        return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
    };
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 14);
    g.deleteAttribute("normal");
    g.deleteAttribute("uv");
    g = mergeVertices(g);
    const craters = Array.from({ length: 5 + Math.floor(rand() * 7) }, () => ({ c: unit(), r: 0.18 + rand() * 0.4, depth: 0.05 + rand() * 0.09 }));
    const stretch = new THREE.Vector3(1.05 + rand() * 0.3, 0.78 + rand() * 0.15, 0.9 + rand() * 0.2);
    const tone = ROCK_TONES[seed % ROCK_TONES.length];
    const base = new THREE.Color().setRGB(tone[0], tone[1], tone[2], THREE.SRGBColorSpace);
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).normalize();
        // big lumps, sharp ridges, and fine grit
        let h = fbm(noise, p.x * 1.2 + 7, p.y * 1.2, p.z * 1.2, 3) * 0.42;
        h += (0.5 - Math.abs(fbm(noise, p.x * 3 + 11, p.y * 3, p.z * 3 + 5, 3))) * 0.12;
        h += fbm(noise, p.x * 9, p.y * 9 + 3, p.z * 9, 2) * 0.035;
        let dark = 0;
        for (const c of craters) {
            const d = Math.acos(THREE.MathUtils.clamp(p.dot(c.c), -1, 1)) / c.r;
            if (d < 1) {
                h -= c.depth * (1 - d * d);
                dark = Math.max(dark, (1 - d) * 0.35);
            } else if (d < 1.5) h += c.depth * 0.4 * (1 - (d - 1) / 0.5);
        }
        const v = (0.82 + fbm(noise, p.x * 3 + 20, p.y * 3, p.z * 3, 3) * 0.5) * (1 - dark);
        pos.setXYZ(i, p.x * (1 + h) * stretch.x, p.y * (1 + h) * stretch.y, p.z * (1 + h) * stretch.z);
        col[i * 3] = base.r * v;
        col[i * 3 + 1] = base.g * v;
        col[i * 3 + 2] = base.b * v;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
}

/**
 * The rocks' material: their colours, and grit finer than the geometry can
 * carry, noise over the surface that roughens its light and speckles it.
 */
export function rockMaterial() {
    const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    rockMat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader
            .replace("#include <common>", "#include <common>\nvarying vec3 vRock;")
            .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRock = position;");
        sh.fragmentShader = sh.fragmentShader
            .replace(
                "#include <common>",
                `#include <common>
                varying vec3 vRock;
                ${noiseGlsl("rockHash", "rockNoise")}
                float rockGrit(vec3 p) { return rockNoise(p * 5.0) * 0.55 + rockNoise(p * 13.0) * 0.3 + rockNoise(p * 31.0) * 0.15; }
                vec3 rockBump(vec3 pos, vec3 n, vec2 dh, float face) {
                    vec3 sx = normalize(dFdx(pos));
                    vec3 sy = normalize(dFdy(pos));
                    vec3 r1 = cross(sy, n);
                    vec3 r2 = cross(n, sx);
                    float det = dot(sx, r1) * face;
                    return normalize(abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2));
                }`,
            )
            .replace("#include <color_fragment>", "#include <color_fragment>\nfloat grit = rockGrit(vRock);\ndiffuseColor.rgb *= 0.78 + grit * 0.4;")
            .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = rockBump(-vViewPosition, normal, vec2(dFdx(grit), dFdy(grit)) * 2.2, faceDirection);");
    };
    return rockMat;
}
