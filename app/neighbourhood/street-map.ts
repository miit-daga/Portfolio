import { TILE, type View } from "@/lib/neighbourhood";
import { levelOf, nearest, squaresOn, type Ask, type Name, type Screen, type StillAsk, type Street, type Told } from "./tiles";

// The street map on the page: the pictures map.worker.ts makes of the ground, slid and
// scaled to wherever it's looked at from. That's quick, however many streets are on them.

type G = CanvasRenderingContext2D;
type Still = StillAsk & { picture: ImageBitmap; from: number };

const BLEND = 0.3; // zooms over which one zoom's squares give way to the next's
const STILL_TILL = 0.4; // zooms from its own at which a still has gone
export const SHARPEN_MS = 220;
const smooth = (t: number) => t * t * (3 - 2 * t);
const within = (v: number) => Math.max(0, Math.min(1, v));

/** Puts a picture, or part of one, on whole dots, so squares meet without a line between. */
function put(g: G, k: number, picture: ImageBitmap, { x, y, side }: { x: number; y: number; side: number }, { dx, dy, share } = { dx: 0, dy: 0, share: 1 }) {
    const on = (n: number) => Math.round(n * k) / k;
    const [left, top] = [on(x), on(y)];
    const dots = picture.width;
    g.drawImage(picture, dx * dots, dy * dots, share * dots, share * dots, left, top, on(x + side) - left, on(y + side) - top);
}

/** The pictures there are, the newest kept longest, and the names that go with the ground. */
function makeShelf(most: number) {
    const cells = new Map<string, ImageBitmap>();
    const ground = new Map<string, { names: Name[]; streets: Street[] }>();
    const stills: Still[] = [];
    const keepCell = (key: string, picture: ImageBitmap) => {
        cells.get(key)?.close();
        cells.set(key, picture);
        for (const [old, p] of cells) {
            if (cells.size <= most) break;
            p.close();
            cells.delete(old);
        }
    };
    const keepStill = (ask: StillAsk, picture: ImageBitmap) => {
        stills.unshift({ ...ask, picture, from: performance.now() });
        stills.splice(2).forEach((s) => s.picture.close());
    };
    return {
        cells,
        ground,
        stills,
        take(told: Told) {
            if (told.kind === "cell") keepCell(told.key, told.picture);
            else if (told.kind === "still") keepStill(told.ask, told.picture);
            else ground.set(told.key, told);
        },
        /** What's here and wanted again is kept longest. */
        touch(key: string) {
            const has = cells.get(key);
            if (has && cells.delete(key)) cells.set(key, has);
        },
        clear: () => [...cells.values(), ...stills.map((st) => st.picture)].forEach((p) => p.close()),
    };
}
type Shelf = ReturnType<typeof makeShelf>;
type Seen = { v: View; s: Screen; k: number };

/** A zoom's squares; for one that hasn't come, up to `out` zooms farther, the part it is of another. */
function drawLevel(g: G, { cells }: Shelf, { v, s, k }: Seen, z: number, out: number) {
    for (const spot of squaresOn(v, s, z)) {
        const from = nearest(spot.key, (key) => cells.get(key), out);
        if (from) put(g, k, from.it, spot, from);
    }
}
function drawStill(g: G, st: Still, { v, s }: Seen, shown: number) {
    const by = 2 ** (v.z - st.view.z);
    const k = TILE * 2 ** v.z;
    g.globalAlpha = shown;
    g.drawImage(st.picture, s.cx + (st.view.x - v.x) * k - st.screen.cx * by, s.cy + (st.view.y - v.y) * k - st.screen.cy * by, st.screen.w * by, st.screen.h * by);
    g.globalAlpha = 1;
}
/** Whether a still is of just this: the same place, on the same screen. */
function isOf(st: StillAsk, ask: StillAsk) {
    const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);
    return st.k === ask.k && same(st.screen, ask.screen) && same(st.view, ask.view);
}

export function makeMap(onCome: () => void) {
    // (a phone has fewer on its screen, and less room to keep them)
    const most = window.innerWidth < 800 ? 45 : 90;
    const shelf = makeShelf(most);
    const { cells, stills } = shelf;
    const worker = typeof OffscreenCanvas === "undefined" ? null : new Worker(new URL("./map.worker.ts", import.meta.url));
    if (worker) {
        worker.onmessage = ({ data }: MessageEvent<Told>) => {
            shelf.take(data);
            onCome();
        };
    }
    return {
        ground: shelf.ground,
        /** Asks for the ground at some views, the most wanted first, and for a sharp still of one. */
        want(views: View[], sharp: StillAsk, names: string[]) {
            const all = new Set(views.flatMap((v) => squaresOn(v, sharp.screen, levelOf(v.z)).map((t) => t.key)));
            const keys = [...all].slice(0, most - 10);
            keys.forEach(shelf.touch);
            const there = stills.some((st) => isOf(st, sharp));
            worker?.postMessage({ cells: keys.filter((key) => !cells.has(key)), still: there ? null : sharp, names: names.filter((key) => !shelf.ground.has(key)) } satisfies Ask);
        },
        draw(g: G, seen: Seen, now: number) {
            const { v, s } = seen;
            g.fillStyle = "#0a0d12";
            g.fillRect(0, 0, s.w, s.h);
            const z = levelOf(v.z);
            const come = z > 0 ? smooth(within((v.z - z - 0.9) / BLEND)) : 1;
            const whole = squaresOn(v, s, z).every((t) => cells.has(t.key));
            if (!whole && stills[0]) drawStill(g, stills[0], seen, 1);
            if (z > 0 && (come < 1 || !whole)) drawLevel(g, shelf, seen, z - 1, 7);
            g.globalAlpha = come;
            drawLevel(g, shelf, seen, z, 0);
            g.globalAlpha = 1;
            for (const st of [...stills].reverse()) {
                const shown = smooth(within(1 - Math.abs(v.z - st.view.z) / STILL_TILL)) * within((now - st.from) / SHARPEN_MS);
                if (shown > 0) drawStill(g, st, seen, shown);
            }
        },
        stop() {
            worker?.terminate();
            shelf.clear();
        },
    };
}
