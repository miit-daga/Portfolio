import { TILE } from "@/lib/neighbourhood";
import { readTile, type Feature, type Layer } from "@/lib/vector-tile";
import { DEEPEST, dataFor, levelOf, nearest, squaresOn, type Ask, type Name, type StillAsk, type Street, type Told } from "./tiles";

// Draws the street map, on a thread of its own, so the page can move while it does. From
// OpenFreeMap's shapes (OpenStreetMap's data), in the site's colours. It's told which
// squares are wanted, the most wanted first, and maybe a still; the latest asking is the
// one that counts.

const SOURCE = "https://tiles.openfreemap.org/planet";
const AT_ONCE = 6;
const KEPT = 160; // tiles of data
const DOTS = 640; // across a square's picture
const SEEN_AT = 1.4; // zooms past its own at which a square is mostly seen

type Style = { id: string; layer: string; fill?: string; stroke?: string; /** its colour close to, where it's broad */ near?: string; wide?: (z: number) => number; from?: number; has?: (f: Feature) => boolean };
const TRUE_FROM = 17; // from here in, a street is as wide as the real one, about
const grows = (at: number, by: number, least = 0) => (z: number) => Math.max(least, (Math.min(z, TRUE_FROM) - at) * by) * 2 ** Math.max(0, z - TRUE_FROM);
const isClass = (...all: string[]) => (f: Feature) => all.includes(String(f.props.class));
const STYLES: Style[] = [
    { id: "green", layer: "landcover", fill: "#0d1713", has: isClass("grass", "wood", "wetland", "farmland") },
    { id: "park", layer: "park", fill: "#0e1c16" },
    { id: "water", layer: "water", fill: "#0c2233" },
    { id: "river", layer: "waterway", stroke: "#0f2a3f", wide: grows(9, 0.4, 0.6) },
    { id: "border", layer: "boundary", stroke: "#2b3340", wide: () => 0.8, has: (f) => Number(f.props.admin_level) <= 4 },
    { id: "building", layer: "building", fill: "#171d27", from: 14.5 },
    { id: "path", layer: "transportation", stroke: "#20262f", wide: grows(14.5, 0.5), from: 15, has: isClass("path", "track", "service") },
    { id: "rail", layer: "transportation", stroke: "#2a2f3a", wide: grows(11, 0.3, 0.6), from: 11, has: isClass("rail", "transit") },
    { id: "minor", layer: "transportation", stroke: "#2a323e", wide: grows(11.4, 0.85, 0.4), from: 12.5, has: isClass("minor") },
    { id: "middling", layer: "transportation", stroke: "#3a4350", near: "#262d38", wide: grows(9.6, 0.8, 0.6), from: 10, has: isClass("secondary", "tertiary") },
    { id: "main", layer: "transportation", stroke: "#6a5b41", near: "#322d25", wide: grows(7.5, 0.72, 0.6), has: isClass("motorway", "trunk", "primary") },
];
const RANKS = ["country", "state", "city", "town", "suburb", "village", "quarter", "neighbourhood"];

// (typed as the little of it that's used: the project's types are a page's, not a worker's)
const thread = self as unknown as { onmessage: ((e: MessageEvent<Ask>) => void) | null; postMessage: (told: Told, give: Transferable[]) => void };
type G = OffscreenCanvasRenderingContext2D;
type Ways = Map<Style, Path2D>;

// ---- the data ----------------------------------------------------------------------------

function pathOf(f: Feature, into: Path2D) {
    for (const l of f.lines) for (let i = 0; i < l.length; i += 2) into[i ? "lineTo" : "moveTo"](l[i], l[i + 1]);
}
const called = (f: Feature) => String(f.props["name:en"] ?? f.props["name:latin"] ?? f.props.name ?? "");

/** What's on a tile, made ready to draw. (All in 4096ths of its side.) */
function waysOf(layers: Record<string, Layer>): Ways {
    return new Map(
        STYLES.map((s) => {
            const path = new Path2D();
            for (const f of layers[s.layer]?.features ?? []) if (f.type !== 1 && (s.has?.(f) ?? true)) pathOf(f, path);
            return [s, path];
        }),
    );
}
function namesOf(layers: Record<string, Layer>) {
    const names = (layers.place?.features ?? []).map((f): Name => ({ text: called(f), x: f.lines[0]?.[0] ?? 0, y: f.lines[0]?.[1] ?? 0, rank: RANKS.indexOf(String(f.props.class)) }));
    const streets = (layers.transportation_name?.features ?? []).map((f): Street => ({ text: called(f), lines: f.lines.filter((l) => l.length > 3) }));
    return { names: names.filter((n) => n.text && n.rank >= 0).sort((a, b) => a.rank - b.rank), streets: streets.filter((s) => s.text && s.lines.length) };
}

const data = new Map<string, Ways>();
const coming = new Set<string>();
let wanted: string[] = [];
const failed = new Map<string, number>(); // how often each has
const [AGAIN_MS, AGAIN] = [3000, 3];
let address: Promise<string> | null = null;
const findAddress = () =>
    fetch(SOURCE, { signal: AbortSignal.timeout(12_000) })
        .then((r) => r.json())
        .then((d: { tiles: string[] }) => d.tiles[0]);

async function fetchTile(key: string) {
    address ??= findAddress().catch((e) => {
        address = null; // (asked again with the next tile)
        throw e;
    });
    const [z, x, y] = key.split("/");
    const r = await fetch((await address).replace("{z}", z).replace("{x}", x).replace("{y}", y), { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(`${key}: ${r.status}`);
    const layers = readTile(new Uint8Array(await r.arrayBuffer()));
    data.set(key, waysOf(layers));
    for (const old of data.keys()) if (data.size > KEPT) data.delete(old);
    thread.postMessage({ kind: "names", key, ...namesOf(layers) }, []);
}
/** A tile that didn't come is asked for again, a little later each time, while it's still wanted. */
function later(key: string) {
    wanted = wanted.filter((k) => k !== key);
    const times = (failed.get(key) ?? 0) + 1;
    failed.set(key, times);
    if (times > AGAIN) return; // (till it's next asked for)
    setTimeout(() => {
        if (wanted.includes(key) || !keysOf(ask).includes(key)) return;
        wanted.push(key);
        fetchMore();
    }, AGAIN_MS * times);
}
function fetchMore() {
    while (coming.size < AT_ONCE) {
        const key = wanted.find((k) => !data.has(k) && !coming.has(k));
        if (!key) return;
        coming.add(key);
        fetchTile(key)
            .then(
                () => {
                    failed.delete(key);
                    return work();
                },
                () => later(key),
            )
            .finally(() => {
                coming.delete(key);
                fetchMore();
            });
    }
}

// ---- the drawing -------------------------------------------------------------------------

/** A colour so far (0 to 1) from one to another. */
function between(a: string, b: string, t: number) {
    const at = Math.max(0, Math.min(1, t));
    const of = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
    return `rgb(${[0, 1, 2].map((i) => Math.round(of(a, i) + (of(b, i) - of(a, i)) * at)).join(",")})`;
}

/** One tile's shapes, already scaled and in place; `dot`: how many of its units a pixel is. */
function paint(g: G, ways: Ways, z: number, dot: number) {
    g.lineJoin = g.lineCap = "round";
    for (const [s, path] of ways) {
        if (z < (s.from ?? 0)) continue;
        if (s.fill) {
            g.fillStyle = s.fill;
            g.fill(path, "evenodd");
        }
        if (s.stroke && s.wide) {
            g.strokeStyle = s.near ? between(s.stroke, s.near, (z - TRUE_FROM) / 2.5) : s.stroke;
            g.lineWidth = s.wide(z) * dot;
            g.stroke(path);
        }
    }
}

function sheet(w: number, h: number) {
    const cv = new OffscreenCanvas(w, h);
    // (drawn by this thread, not by the graphics chip the page is moving with)
    const g = cv.getContext("2d", { willReadFrequently: true, alpha: false });
    if (!g) throw new Error("nothing to draw on");
    g.fillStyle = "#0a0d12";
    g.fillRect(0, 0, w, h);
    return { cv, g };
}

function drawCell(key: string) {
    const from = nearest(key, (k) => data.get(k));
    if (!from) return;
    const { cv, g } = sheet(DOTS, DOTS);
    const side = DOTS / from.share;
    g.setTransform(side / 4096, 0, 0, side / 4096, -from.dx * side, -from.dy * side);
    const z = Number(key.split("/")[0]) + SEEN_AT;
    // (as wide as it'd be then, on a square this many dots across)
    paint(g, from.it, z, (4096 / side) * (DOTS / (TILE * 2 ** SEEN_AT)));
    const picture = cv.transferToImageBitmap();
    thread.postMessage({ kind: "cell", key, picture }, [picture]);
}

const groundOf = ({ view, screen }: StillAsk) => squaresOn(view, screen, Math.min(DEEPEST, levelOf(view.z)));
function drawStill(ask: StillAsk) {
    const { view, screen, k } = ask;
    const { cv, g } = sheet(Math.round(screen.w * k), Math.round(screen.h * k));
    for (const { key, x, y, side } of groundOf(ask)) {
        const ways = data.get(key);
        if (!ways) continue;
        g.save();
        g.setTransform(k, 0, 0, k, 0, 0);
        g.beginPath();
        g.rect(x, y, side + 0.5, side + 0.5);
        g.clip();
        g.translate(x, y);
        g.scale(side / 4096, side / 4096);
        paint(g, ways, view.z, 4096 / side);
        g.restore();
    }
    const picture = cv.transferToImageBitmap();
    thread.postMessage({ kind: "still", ask, picture }, [picture]);
}

// ---- what's asked for --------------------------------------------------------------------

let ask: Ask = { cells: [], still: null, names: [] };
let working = false;

/** The next thing there's all the data for; null when there's nothing to do for now. */
function nextJob(): (() => void) | null {
    const { still, cells } = ask;
    if (still && groundOf(still).every((s) => data.has(s.key))) {
        ask = { ...ask, still: null };
        return () => drawStill(still);
    }
    const i = cells.findIndex((key) => data.has(dataFor(key)));
    if (i < 0) return null;
    ask = { ...ask, cells: cells.filter((_, n) => n !== i) };
    return () => drawCell(cells[i]);
}
async function work() {
    if (working) return;
    working = true;
    for (let job = nextJob(); job; job = nextJob()) {
        try {
            job();
        } catch {
            // (nothing to draw on just now: left for the next asking, and the rest goes on)
        }
        // (a breath between, for a newer asking to be heard)
        await new Promise((r) => setTimeout(r));
    }
    working = false;
}

/** The tiles of data an asking needs, the most wanted first. */
const keysOf = ({ still, names, cells }: Ask) => [...new Set([...(still ? groundOf(still).map((s) => s.key) : []), ...names, ...cells.map(dataFor)])];

thread.onmessage = ({ data: latest }) => {
    ask = latest;
    wanted = keysOf(ask);
    fetchMore();
    void work();
};
