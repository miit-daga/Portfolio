import { ACROSS, FINEST, LEVELS, levelRound, wantedFrom } from "@/lib/up";

// The satellite pictures of the town and round it, level by level, as they're wanted: near
// by Sentinel-2's, without clouds, put together by EOX (2016; CC BY 4.0); and from higher
// up, where those are patchy, NASA's Blue Marble.

const NEAR_TO = 9; // the zoom from which it's Sentinel-2's
const addressOf = (z: number, x: number, y: number) =>
    z >= NEAR_TO ? `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg` : `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/${z}/${y}/${x}.jpeg`;
const DOTS = 256;
export const SIDE = ACROSS * DOTS;
const AHEAD = 0.3; // of the height a level's wanted from: it's fetched this much sooner

const load = (z: number, x: number, y: number) =>
    new Promise<HTMLImageElement>((done, fail) => {
        const im = new Image();
        im.crossOrigin = "anonymous";
        im.onload = () => done(im);
        im.onerror = () => fail(new Error(`${z}/${x}/${y}`));
        im.src = addressOf(z, ((x % 2 ** z) + 2 ** z) % 2 ** z, y);
    });

/** `onLevel` is given each level's picture once all of it that's coming has come. */
export function gatherTiles(place: { lat: number; lon: number }, onLevel: (i: number, picture: HTMLCanvasElement) => void) {
    const asked = new Set<number>();
    let on = true;
    const gather = async (i: number) => {
        const z = FINEST - i;
        const { x0, y0 } = levelRound(place, z);
        const cv = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE });
        const g = cv.getContext("2d");
        const spots = Array.from({ length: ACROSS * ACROSS }, (_, k) => [k % ACROSS, Math.floor(k / ACROSS)]);
        const came = await Promise.allSettled(spots.map(([x, y]) => load(z, x0 + x, y0 + y).then((im) => g?.drawImage(im, x * DOTS, y * DOTS))));
        // (a hole in it would show as black: better the next level's)
        if (on && came.every((c) => c.status === "fulfilled")) onLevel(i, cv);
    };
    return {
        /** What's wanted from this high up. */
        from(km: number) {
            for (let i = 0; i < LEVELS; i++) {
                if (asked.has(i) || km < wantedFrom(FINEST - i) * AHEAD) continue;
                asked.add(i);
                void gather(i);
            }
        },
        stop: () => void (on = false),
    };
}
