import { photo, program } from "@/app/eclipse/gl";
import { ACROSS, FINEST, FOV, LEVELS, eyeAt, levelRound } from "@/lib/up";
import { SIDE, gatherTiles } from "./tiles";
import { streetsRound } from "./streets-round";
import { VIEW_GLSL } from "./view-glsl";

// The way up, drawn (WebGL): the town and all round it from above, on a ball the size of
// the Earth, through its air.

const RAD = Math.PI / 180;
const FADE_MS = 700; // a level coming in
const STREETS_TO = [2.2, 9]; // km: from here the streets begin to go, and are gone
const [PICTURES, WAYS, GLOBE, CLOUDS] = [0, 1, 2, 3];
type Place = { lat: number; lon: number };

function makePictures(gl: WebGL2RenderingContext) {
    gl.activeTexture(gl.TEXTURE0 + PICTURES);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(SIDE) + 1, gl.RGBA8, SIDE, SIDE, LEVELS);
    for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, what, how);
}
function putWays(gl: WebGL2RenderingContext, drawn: ImageBitmap) {
    gl.activeTexture(gl.TEXTURE0 + WAYS);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawn);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    drawn.close();
}

/** What there is of one town: its pictures, and its streets, coming in. */
function follow(gl: WebGL2RenderingContext, place: Place) {
    const came = new Array<number>(LEVELS).fill(Infinity);
    let streets = Infinity;
    const tiles = gatherTiles(place, (i, picture) => {
        gl.activeTexture(gl.TEXTURE0 + PICTURES);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, SIDE, SIDE, 1, gl.RGBA, gl.UNSIGNED_BYTE, picture);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        came[i] = performance.now();
    });
    const worker = new Worker(new URL("./streets.worker.ts", import.meta.url));
    worker.onmessage = ({ data }: MessageEvent<ImageBitmap>) => {
        putWays(gl, data);
        streets = performance.now();
        worker.terminate();
    };
    worker.postMessage(place);
    const isIn = (at: number, now: number) => Math.max(0, Math.min(1, (now - at) / FADE_MS));
    return {
        from: tiles.from,
        level: (i: number, now: number) => isIn(came[i], now),
        streets: (now: number) => isIn(streets, now),
        /** whether something is still fading in */
        moving: (now: number) => [...came, streets].some((at) => at <= now && now - at < FADE_MS),
        stop() {
            tiles.stop();
            worker.terminate();
        },
    };
}

export type Seen = { km: number; seconds: number; now: number };
/** Null where the browser can't draw it. */
export function makeView(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    const p = gl && program(gl, VIEW_GLSL, "the view's shader");
    if (!gl || !p) return null;
    makePictures(gl);
    gl.activeTexture(gl.TEXTURE0 + WAYS);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, what, how);
    photo(gl, GLOBE, "/eclipse/earth.webp");
    photo(gl, CLOUDS, "/eclipse/clouds.webp");
    const at = (n: string) => gl.getUniformLocation(p, n);
    ([["pictures", PICTURES], ["ways", WAYS], ["globe", GLOBE], ["clouds", CLOUDS]] as const).forEach(([n, unit]) => gl.uniform1i(at(n), unit));
    const where = Object.fromEntries(["size", "h", "tilt", "half_", "time", "lat", "lon", "back", "streets", "levels", "street"].map((n) => [n, at(n)]));
    let place: Place = { lat: 0, lon: 0 };
    let town: ReturnType<typeof follow> | null = null;

    /** How to get from the flat map, measured from under the camera, to a square of tiles: where the camera is on it, and how much bigger it is. */
    const square = (round: { x0: number; y0: number }, z: number, across: number, under: Place, ready: number) => {
        const n = 2 ** z;
        const s = Math.sin(under.lat * RAD);
        const y = 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
        return [((under.lon / 360 + 0.5) * n - round.x0) / across, (y * n - round.y0) / across, n / across, ready];
    };
    return {
        go(to: Place) {
            town?.stop();
            place = to;
            town = follow(gl, to);
        },
        moving: (now: number) => town?.moving(now) ?? false,
        paint({ km, seconds, now }: Seen) {
            const [cw, ch] = [canvas.clientWidth, canvas.clientHeight];
            if (!town || !cw) return;
            const k = Math.min(window.devicePixelRatio || 1, 1.5, 1700 / cw);
            const [w, h] = [Math.round(cw * k), Math.round(ch * k)];
            if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
            gl.viewport(0, 0, w, h);
            town.from(km);
            const eye = eyeAt(km);
            const under = { lat: place.lat - eye.back / RAD, lon: place.lon };
            const levels = Array.from({ length: LEVELS }, (_, i) => square(levelRound(place, FINEST - i), FINEST - i, ACROSS, under, town?.level(i, now) ?? 0)).flat();
            gl.uniform2f(where.size, w, h);
            gl.uniform4fv(where.levels, levels);
            gl.uniform4fv(where.street, square(streetsRound(place), FINEST, 2, under, town.streets(now)));
            const lines = 1 - Math.max(0, Math.min(1, (km - STREETS_TO[0]) / (STREETS_TO[1] - STREETS_TO[0])));
            for (const [n, v] of [["h", km], ["tilt", eye.tilt], ["half_", Math.tan((FOV / 2) * RAD)], ["time", seconds % 3600], ["lat", under.lat * RAD], ["lon", under.lon * RAD], ["back", eye.back], ["streets", lines]] as const) gl.uniform1f(where[n], v);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        stop: () => town?.stop(),
    };
}
