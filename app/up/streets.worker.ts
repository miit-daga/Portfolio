import { FINEST } from "@/lib/up";
import { readTile, type Feature } from "@/lib/vector-tile";
import { streetsRound } from "./streets-round";

// The town's streets and houses, drawn once on a thread of their own, to lie over the
// satellite picture while it's too near for that to be sharp. From OpenFreeMap's shapes
// (OpenStreetMap's data).

const SOURCE = "https://tiles.openfreemap.org/planet";
const [TILES, DOTS] = [2, 2048];
const isClass = (...all: string[]) => (f: Feature) => all.includes(String(f.props.class));
type Style = { layer: string; fill?: string; stroke?: string; wide?: number; has?: (f: Feature) => boolean };
const STYLES: Style[] = [
    { layer: "landcover", fill: "rgba(74,112,62,.42)", has: isClass("grass", "wood") },
    { layer: "park", fill: "rgba(74,120,62,.42)" },
    { layer: "water", fill: "rgba(38,78,104,.85)" },
    { layer: "waterway", stroke: "rgba(38,78,104,.85)", wide: 3 },
    { layer: "transportation", stroke: "rgba(214,206,192,.6)", wide: 1.6, has: isClass("minor", "service") },
    { layer: "building", fill: "rgba(226,214,196,.62)", stroke: "rgba(70,58,46,.6)", wide: 0.7 },
    { layer: "transportation", stroke: "rgba(238,228,206,.85)", wide: 4, has: isClass("secondary", "tertiary") },
    { layer: "transportation", stroke: "rgba(255,226,170,.95)", wide: 6.5, has: isClass("motorway", "trunk", "primary") },
    { layer: "transportation", stroke: "rgba(120,110,100,.9)", wide: 2, has: isClass("rail") },
];
function pathOf(lines: number[][]) {
    const path = new Path2D();
    for (const l of lines) for (let i = 0; i < l.length; i += 2) path[i ? "lineTo" : "moveTo"](l[i], l[i + 1]);
    return path;
}
type Asked = { lat: number; lon: number };
type Drawn = ImageBitmap;
const thread = self as unknown as { onmessage: ((e: MessageEvent<Asked>) => void) | null; postMessage: (d: Drawn, give: Transferable[]) => void };

/** One that answers in time, and well. */
async function ask(url: string) {
    const r = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r;
}

thread.onmessage = async ({ data }) => {
    const { x0, y0 } = streetsRound(data);
    const cv = new OffscreenCanvas(DOTS, DOTS);
    const g = cv.getContext("2d");
    if (!g) return;
    g.lineJoin = g.lineCap = "round";
    const side = DOTS / TILES;
    const spots = [[0, 0], [1, 0], [0, 1], [1, 1]];
    const load = async () => {
        const address = ((await (await ask(SOURCE)).json()) as { tiles: string[] }).tiles[0];
        return Promise.all(spots.map(async ([x, y]) => readTile(new Uint8Array(await (await ask(address.replace("{z}", String(FINEST)).replace("{x}", String(x0 + x)).replace("{y}", String(y0 + y)))).arrayBuffer()))));
    };
    // (once more a little later if it fails; then the picture stays without its streets, and never with a piece missing)
    const all = await load()
        .catch(() => new Promise((r) => setTimeout(r, 3000)).then(load))
        .catch(() => null);
    if (!all) return;
    for (const s of STYLES) {
        all.forEach((layers, k) => {
            const shapes = (layers[s.layer]?.features ?? []).filter((f) => f.type !== 1 && (s.has?.(f) ?? true));
            const path = pathOf(shapes.flatMap((f) => f.lines));
            g.setTransform(side / 4096, 0, 0, side / 4096, spots[k][0] * side, spots[k][1] * side);
            if (s.fill) {
                g.fillStyle = s.fill;
                g.fill(path, "evenodd");
            }
            if (s.stroke && s.wide) {
                g.strokeStyle = s.stroke;
                g.lineWidth = (s.wide * 4096) / side;
                g.stroke(path);
            }
        });
    }
    const drawn = cv.transferToImageBitmap();
    thread.postMessage(drawn, [drawn]);
};
