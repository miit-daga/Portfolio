import { FINEST } from "@/lib/up";
import { fetchTile, isClass, pathOf, shapesOf, tileAddress, type Feature } from "@/lib/vector-tile";
import { streetsRound } from "./streets-round";

// The town's streets and houses, drawn once on a thread of their own, to lie over the
// satellite picture while it's too near for that to be sharp. From OpenFreeMap's shapes
// (OpenStreetMap's data).

const SOURCE = "https://tiles.openfreemap.org/planet";
const [TILES, DOTS] = [2, 2048];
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
type Asked = { lat: number; lon: number };
type Drawn = ImageBitmap;
const thread = self as unknown as { onmessage: ((e: MessageEvent<Asked>) => void) | null; postMessage: (d: Drawn, give: Transferable[]) => void };

thread.onmessage = async ({ data }) => {
    const { x0, y0 } = streetsRound(data);
    const cv = new OffscreenCanvas(DOTS, DOTS);
    const g = cv.getContext("2d");
    if (!g) return;
    g.lineJoin = g.lineCap = "round";
    const side = DOTS / TILES;
    const spots = [[0, 0], [1, 0], [0, 1], [1, 1]];
    const load = async () => {
        const address = await tileAddress(SOURCE);
        return Promise.all(spots.map(([x, y]) => fetchTile(address, FINEST, x0 + x, y0 + y)));
    };
    // (once more a little later if it fails; then the picture stays without its streets, and never with a piece missing)
    const all = await load()
        .catch(() => new Promise((r) => setTimeout(r, 3000)).then(load))
        .catch(() => null);
    if (!all) return;
    for (const s of STYLES) {
        all.forEach((layers, k) => {
            const path = new Path2D();
            for (const f of shapesOf(layers, s.layer, s.has)) pathOf(f, path);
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
