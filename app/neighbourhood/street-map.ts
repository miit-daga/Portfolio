import { TILE, offMap, type Point } from "@/lib/neighbourhood";
import { readTile, type Feature, type Layer } from "@/lib/vector-tile";

// A street map in the site's own colours, drawn from OpenFreeMap's shapes (OpenStreetMap's
// data). Only what's on the screen is asked for, and what has come is kept.

/** What's in the middle of the box, where on the screen that is, and how close it's seen. */
export type View = Point & { z: number };
export type Screen = { w: number; h: number; /** where the view's middle is on it */ cx: number; cy: number };

const SOURCE = "https://tiles.openfreemap.org/planet";
const CLOSEST = 14; // the last zoom there are tiles for; past it they're drawn bigger
const AT_ONCE = 6;
type Name = { text: string; x: number; y: number; rank: number };
type Street = { text: string; line: number[] };
type Tile = { ways: Map<Style, Path2D>; names: Name[]; streets: Street[] };
type Slot = { tile: Tile | null; from: number };

type Style = { id: string; layer: string; fill?: string; stroke?: string; wide?: (z: number) => number; from?: number; has?: (f: Feature) => boolean };
const grows = (at: number, by: number, least = 0) => (z: number) => Math.max(least, (z - at) * by);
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
    { id: "middling", layer: "transportation", stroke: "#3a4350", wide: grows(9.6, 0.8, 0.6), from: 10, has: isClass("secondary", "tertiary") },
    { id: "main", layer: "transportation", stroke: "#6a5b41", wide: grows(7.5, 0.72, 0.6), has: isClass("motorway", "trunk", "primary") },
];
const RANKS = ["country", "state", "city", "town", "suburb", "village", "quarter", "neighbourhood"];

const BIG = 3; // countries, states and cities

function pathOf(f: Feature, into: Path2D) {
    for (const l of f.lines) for (let i = 0; i < l.length; i += 2) into[i ? "lineTo" : "moveTo"](l[i], l[i + 1]);
}
const called = (f: Feature) => String(f.props["name:en"] ?? f.props["name:latin"] ?? f.props.name ?? "");

/** What's on a tile, made ready to draw. (All in 4096ths of its side.) */
function makeTile(layers: Record<string, Layer>): Tile {
    const ways = new Map<Style, Path2D>();
    for (const s of STYLES) {
        const path = new Path2D();
        for (const f of layers[s.layer]?.features ?? []) if (f.type !== 1 && (s.has?.(f) ?? true)) pathOf(f, path);
        ways.set(s, path);
    }
    const names = (layers.place?.features ?? []).map((f): Name => ({ text: called(f), x: f.lines[0]?.[0] ?? 0, y: f.lines[0]?.[1] ?? 0, rank: RANKS.indexOf(String(f.props.class)) }));
    const streets = (layers.transportation_name?.features ?? []).map((f): Street => ({ text: called(f), line: f.lines[0] ?? [] }));
    return { ways, names: names.filter((n) => n.text && n.rank >= 0).sort((a, b) => a.rank - b.rank), streets: streets.filter((s) => s.text && s.line.length > 3) };
}

/** The tiles, asked for as they're needed, a few at a time and the latest wanted first. */
function makeStore(onCome: () => void) {
    const slots = new Map<string, Slot>();
    let queue: string[] = [];
    let busy = 0;
    const address = fetch(SOURCE, { signal: AbortSignal.timeout(12_000) })
        .then((r) => r.json())
        .then((d: { tiles: string[] }) => d.tiles[0]);
    const ask = async (key: string) => {
        const [z, x, y] = key.split("/");
        const url = (await address).replace("{z}", z).replace("{x}", x).replace("{y}", y);
        const r = await fetch(url, { signal: AbortSignal.timeout(15_000) });
        if (!r.ok) throw new Error(`${key}: ${r.status}`);
        slots.set(key, { tile: makeTile(readTile(new Uint8Array(await r.arrayBuffer()))), from: performance.now() });
        onCome();
    };
    const next = () => {
        while (busy < AT_ONCE && queue.length) {
            const key = queue.pop()!;
            busy++;
            ask(key)
                .catch(() => slots.delete(key)) // (asked for again when it's next wanted)
                .finally(() => {
                    busy--;
                    next();
                });
        }
    };
    return {
        get: (key: string) => slots.get(key)?.tile ?? null,
        want(keys: string[]) {
            const fresh = keys.filter((k) => !slots.has(k));
            fresh.forEach((k) => slots.set(k, { tile: null, from: 0 }));
            queue = [...queue, ...fresh];
            next();
        },
        has: (keys: string[]) => keys.every((k) => slots.get(k)?.tile),
    };
}

type Spot = { key: string; x: number; y: number; side: number };
/** The tiles on the screen at a view, and where each goes. */
function tilesOn(v: View, s: Screen): Spot[] {
    const z = Math.max(0, Math.min(CLOSEST, Math.floor(v.z - 0.8)));
    const [many, side] = [2 ** z, TILE * 2 ** (v.z - z)];
    const [left, top] = [v.x * many - s.cx / side, v.y * many - s.cy / side];
    const all: Spot[] = [];
    for (let y = Math.max(0, Math.floor(top)); y < Math.min(many, top + s.h / side); y++) {
        for (let x = Math.floor(left); x < left + s.w / side; x++) all.push({ key: `${z}/${((x % many) + many) % many}/${y}`, x: (x - left) * side, y: (y - top) * side, side });
    }
    return all;
}
/** The nearest thing there is to a tile that hasn't come: one farther out that has it in it, and which part. */
function standIn(store: ReturnType<typeof makeStore>, spot: Spot) {
    let [z, x, y] = spot.key.split("/").map(Number);
    let [dx, dy, share] = [0, 0, 1];
    while (z > 0) {
        [dx, dy, share] = [(dx + (x % 2)) / 2, (dy + (y % 2)) / 2, share / 2];
        [z, x, y] = [z - 1, Math.floor(x / 2), Math.floor(y / 2)];
        const tile = store.get(`${z}/${x}/${y}`);
        if (tile) return { tile, dx, dy, share };
    }
    return null;
}

export function makeMap(onCome: () => void) {
    const store = makeStore(onCome);
    const ways = (g: CanvasRenderingContext2D, k: number, spot: Spot, v: View) => {
        const own = store.get(spot.key);
        const from = own ? { tile: own, dx: 0, dy: 0, share: 1 } : standIn(store, spot);
        if (!from) return;
        const scale = spot.side / from.share / 4096;
        g.save();
        g.beginPath();
        g.rect(spot.x, spot.y, spot.side + 0.5, spot.side + 0.5);
        g.clip();
        g.translate(spot.x - (from.dx / from.share) * spot.side, spot.y - (from.dy / from.share) * spot.side);
        g.scale(scale, scale);
        for (const [s, path] of from.tile.ways) {
            if (v.z < (s.from ?? 0)) continue;
            if (s.fill) {
                g.fillStyle = s.fill;
                g.fill(path, "evenodd");
            }
            if (s.stroke && s.wide) {
                g.strokeStyle = s.stroke;
                g.lineWidth = s.wide(v.z) / scale;
                g.stroke(path);
            }
        }
        g.restore();
    };
    return {
        /** Asks for what a view needs; `ready` says whether it's all there. */
        want: (v: View, s: Screen) => store.want(tilesOn(v, s).map((t) => t.key)),
        ready: (v: View, s: Screen) => store.has(tilesOn(v, s).map((t) => t.key)),
        draw(g: CanvasRenderingContext2D, k: number, v: View, s: Screen) {
            g.fillStyle = "#0a0d12";
            g.fillRect(0, 0, s.w, s.h);
            g.lineJoin = g.lineCap = "round";
            for (const t of tilesOn(v, s)) ways(g, k, t, v);
        },
        /** The names of places, and of streets close to; none over another, or over what's `taken`. */
        write(g: CanvasRenderingContext2D, font: string, v: View, s: Screen, taken: DOMRect[]) {
            const free = (x: number, y: number, w: number, h: number) => {
                const box = new DOMRect(x - w / 2 - 6, y - h / 2 - 4, w + 12, h + 8);
                if (taken.some((t) => t.left < box.right && t.right > box.left && t.top < box.bottom && t.bottom > box.top)) return false;
                taken.push(box);
                return true;
            };
            const spots = tilesOn(v, s).flatMap((t) => ({ t, tile: store.get(t.key) }));
            g.textAlign = "center";
            g.textBaseline = "middle";
            for (const { t, tile } of spots) writePlaces(g, font, { t, tile, z: v.z }, free);
            if (v.z > 15.2) for (const { t, tile } of spots) writeStreets(g, font, { t, tile }, free);
        },
        centre: (v: View) => offMap(v),
    };
}
type Free = (x: number, y: number, w: number, h: number) => boolean;

function writePlaces(g: CanvasRenderingContext2D, font: string, { t, tile, z }: { t: Spot; tile: Tile | null; z: number }, free: Free) {
    // (big places from far off, small ones close to)
    const [most, least] = [Math.min(7, Math.floor(z / 2)), z > 13.5 ? 4 : 0];
    for (const n of tile?.names ?? []) {
        if (n.rank > most || n.rank < least) continue;
        const size = n.rank < BIG ? 14 : 12;
        g.font = `${n.rank < BIG ? 600 : 500} ${size}px ${font}`;
        const [x, y] = [t.x + (n.x / 4096) * t.side, t.y + (n.y / 4096) * t.side];
        if (!free(x, y, g.measureText(n.text).width, size)) continue;
        g.lineWidth = 3;
        g.strokeStyle = "#0a0d12";
        g.strokeText(n.text, x, y);
        g.fillStyle = n.rank < BIG ? "#aeb8c6" : "#77818f";
        g.fillText(n.text, x, y);
    }
}

/** Along the longest straight of each street that's long enough for its name. */
function writeStreets(g: CanvasRenderingContext2D, font: string, { t, tile }: { t: Spot; tile: Tile | null }, free: Free) {
    const k = t.side / 4096;
    g.font = `400 11px ${font}`;
    g.fillStyle = "#6b7582";
    for (const { text, line } of tile?.streets ?? []) {
        let [best, long] = [-1, 0];
        for (let i = 0; i + 3 < line.length; i += 2) {
            const l = Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]) * k;
            if (l > long) [best, long] = [i, l];
        }
        const wide = g.measureText(text).width;
        if (best < 0 || long < wide * 0.9) continue;
        const [x, y] = [t.x + ((line[best] + line[best + 2]) / 2) * k, t.y + ((line[best + 1] + line[best + 3]) / 2) * k];
        if (!free(x, y, wide * 0.8, 14)) continue;
        const a = Math.atan2(line[best + 3] - line[best + 1], line[best + 2] - line[best]);
        g.save();
        g.translate(x, y);
        g.rotate(Math.abs(a) > Math.PI / 2 ? a + Math.PI : a);
        g.fillText(text, 0, 0);
        g.restore();
    }
}
