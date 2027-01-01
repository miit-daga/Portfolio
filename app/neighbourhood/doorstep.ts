import { onMap, type LatLon } from "@/lib/neighbourhood";
import { DEEPEST, type Name, type Street } from "./tiles";

// Where in town something would stand: the street it's on, or the nearest, or failing
// that the nearest place with a name.

const ROUND_M = 40_075_016.686;
const ON_M = 14;
const BY_M = 130;
const PLACE_M = 2500;

/** The tile of data a spot is on. */
export function tileOf(p: LatLon) {
    const [m, many] = [onMap(p), 2 ** DEEPEST];
    return `${DEEPEST}/${((Math.floor(m.x * many) % many) + many) % many}/${Math.floor(m.y * many)}`;
}

/** How far a spot is from a line, both in a tile's own units. */
function offLine([px, py]: [number, number], line: number[]) {
    let near = Infinity;
    for (let i = 0; i + 3 < line.length; i += 2) {
        const [ax, ay, dx, dy] = [line[i], line[i + 1], line[i + 2] - line[i], line[i + 3] - line[i + 1]];
        const along = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
        near = Math.min(near, Math.hypot(px - ax - along * dx, py - ay - along * dy));
    }
    return near;
}
const nearestOf = <T>(all: T[], off: (t: T) => number) => all.reduce<{ it: T | null; far: number }>((best, it) => (off(it) < best.far ? { it, far: off(it) } : best), { it: null, far: Infinity });

/** "on Park Street", "beside Park Street", "near Esplanade"; null where nothing has a name. */
export function doorstep(p: LatLon, { names, streets }: { names: Name[]; streets: Street[] }): string | null {
    const [m, many] = [onMap(p), 2 ** DEEPEST];
    const spot: [number, number] = [(((m.x * many) % 1) + 1) % 1 * 4096, ((m.y * many) % 1) * 4096];
    const metres = (ROUND_M * Math.cos((p.lat * Math.PI) / 180)) / many / 4096;
    const street = nearestOf(streets, (s) => Math.min(...s.lines.map((l) => offLine(spot, l))) * metres);
    if (street.it && street.far <= BY_M) return `${street.far <= ON_M ? "on" : "beside"} ${street.it.text}`;
    const place = nearestOf(names, (n) => Math.hypot(n.x - spot[0], n.y - spot[1]) * metres);
    return place.it && place.far <= PLACE_M ? `near ${place.it.text}` : null;
}
