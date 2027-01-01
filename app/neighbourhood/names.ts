import type { View } from "@/lib/neighbourhood";
import { TILE } from "@/lib/neighbourhood";
import { DEEPEST, levelOf, squaresOn, type Name, type Screen, type Spot, type Street } from "./tiles";

// The names of places, and of streets close to. Which of them there's room for is settled
// where the map comes to rest; on the way somewhere they go with the ground, and fade.

type G = CanvasRenderingContext2D;
type Tile = { names: Name[]; streets: Street[] };
/** A name on the ground: `x` and `y` as on the map, the world 1 wide. */
type Put = { text: string; x: number; y: number; font: string; colour: string; turn: number; edged: boolean };
export type Names = { z: number; from: number; all: Put[] };

const BIG = 3; // countries, states and cities
const STREETS_FROM = 15.2;

/** Room for what's `taken` already, and for each other. */
function makeRoom(taken: DOMRect[]) {
    return (x: number, y: number, w: number, h: number) => {
        const box = new DOMRect(x - w / 2 - 6, y - h / 2 - 4, w + 12, h + 8);
        if (taken.some((t) => t.left < box.right && t.right > box.left && t.top < box.bottom && t.bottom > box.top)) return false;
        taken.push(box);
        return true;
    };
}
type Free = ReturnType<typeof makeRoom>;
type On = { t: Spot; tile: Tile; ground: (x: number, y: number) => { x: number; y: number } };

function places(g: G, family: string, { t, tile, ground }: On, z: number, free: Free): Put[] {
    // (big places from far off, small ones close to)
    const [most, least] = [Math.min(7, Math.floor(z / 2)), z > 13.5 ? 4 : 0];
    return tile.names.flatMap((n) => {
        if (n.rank > most || n.rank < least) return [];
        const big = n.rank < BIG;
        const font = big ? `600 14px ${family}` : `500 12px ${family}`;
        g.font = font;
        const [x, y] = [t.x + (n.x / 4096) * t.side, t.y + (n.y / 4096) * t.side];
        if (!free(x, y, g.measureText(n.text).width, big ? 14 : 12)) return [];
        return [{ text: n.text, ...ground(x, y), font, colour: big ? "#aeb8c6" : "#77818f", turn: 0, edged: true }];
    });
}

/** The longest straight of a line: where in it it starts, and how long it is on the screen. */
function straightest(line: number[], k: number) {
    let [best, long] = [-1, 0];
    for (let i = 0; i + 3 < line.length; i += 2) {
        const l = Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]) * k;
        if (l > long) [best, long] = [i, l];
    }
    return { line, best, long };
}
/** Along the longest straight of each street that's long enough for its name: in the first of its pieces that has one. */
function streets(g: G, family: string, { t, tile, ground }: On, free: Free): Put[] {
    const k = t.side / 4096;
    const font = `400 11px ${family}`;
    g.font = font;
    return tile.streets.flatMap(({ text, lines }) => {
        const wide = g.measureText(text).width;
        const fits = lines.map((l) => straightest(l, k)).find((s) => s.best >= 0 && s.long >= wide * 0.9);
        if (!fits) return [];
        const { line, best } = fits;
        const [x, y] = [t.x + ((line[best] + line[best + 2]) / 2) * k, t.y + ((line[best + 1] + line[best + 3]) / 2) * k];
        if (!free(x, y, wide * 0.8, 14)) return [];
        const a = Math.atan2(line[best + 3] - line[best + 1], line[best + 2] - line[best]);
        return [{ text, ...ground(x, y), font, colour: "#6b7582", turn: Math.abs(a) > Math.PI / 2 ? a + Math.PI : a, edged: false }];
    });
}

/** Which names there's room for at a view, none over another or over what's `taken`. */
export function settleNames(g: G, family: string, tiles: Map<string, Tile>, { v, s, taken }: { v: View; s: Screen; taken: DOMRect[] }): Names {
    const free = makeRoom([...taken]);
    const k = TILE * 2 ** v.z;
    const ground = (x: number, y: number) => ({ x: v.x + (x - s.cx) / k, y: v.y + (y - s.cy) / k });
    const on = squaresOn(v, s, Math.min(DEEPEST, levelOf(v.z))).flatMap((t): On[] => {
        const tile = tiles.get(t.key);
        return tile ? [{ t, tile, ground }] : [];
    });
    const all = on.flatMap((o) => places(g, family, o, v.z, free));
    if (v.z > STREETS_FROM) all.push(...on.flatMap((o) => streets(g, family, o, free)));
    return { z: v.z, from: performance.now(), all };
}

export const FADE_MS = 260;
export function drawNames(g: G, names: Names, v: View, s: Screen, now: number) {
    const shown = Math.min(1, (now - names.from) / FADE_MS) * Math.max(0, 1 - Math.abs(v.z - names.z) / 0.45);
    if (shown <= 0) return;
    const k = TILE * 2 ** v.z;
    g.save();
    g.globalAlpha = shown;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 3;
    g.strokeStyle = "#0a0d12";
    const base = g.getTransform();
    for (const n of names.all) {
        g.setTransform(base);
        g.translate(s.cx + (n.x - v.x) * k, s.cy + (n.y - v.y) * k);
        if (n.turn) g.rotate(n.turn);
        g.font = n.font;
        g.fillStyle = n.colour;
        if (n.edged) g.strokeText(n.text, 0, 0);
        g.fillText(n.text, 0, 0);
    }
    g.restore();
}
