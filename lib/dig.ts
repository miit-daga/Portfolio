import { LAND_COLS, LAND_MASK, LAND_ROWS, LAND_STEP } from "@/constants/land-mask";
import { describeLocation } from "@/lib/locate";

// Straight down through the Earth (app/dig): what it's like at every depth, how a fall
// through it would go, and where it comes out. Density is the Preliminary Reference Earth
// Model's (Dziewonski and Anderson, 1981), got from how earthquakes ring through it; the
// pull and the weight of what's above follow from that. Temperatures are the best guesses
// there are, and below a few kilometres they are guesses.

export const RADIUS = 6371;
export const THROUGH = RADIUS * 2;
export const SEA_KM = 3.7; // how deep the sea is, on average
const G = 6.6743e-11;

/** So many grams to the cubic centimetre, by how far it is from the middle. */
const SHELLS: [upTo: number, density: (x: number) => number][] = [
    [1221.5, (x) => 13.0885 - 8.8381 * x * x],
    [3480, (x) => 12.5815 - 1.2638 * x - 3.6426 * x ** 2 - 5.5281 * x ** 3],
    [5701, (x) => 7.9565 - 6.4761 * x + 5.5283 * x ** 2 - 3.0807 * x ** 3],
    [5771, (x) => 5.3197 - 1.4836 * x],
    [5971, (x) => 11.2494 - 8.0298 * x],
    [6151, (x) => 7.1089 - 3.8045 * x],
    [6346.6, (x) => 2.691 + 0.6924 * x],
    [6356, () => 2.9],
    [RADIUS, () => 2.6],
];
const densityAt = (r: number) => 1000 * (SHELLS.find(([upTo]) => r <= upTo) ?? SHELLS[SHELLS.length - 1])[1](r / RADIUS);

/** At every kilometre out from the middle: the pull (m/s²), and the pressure (GPa). */
const INSIDE = (() => {
    const pull = [0];
    let mass = 0;
    for (let r = 1; r <= RADIUS; r++) {
        mass += 4 * Math.PI * ((r - 0.5) * 1000) ** 2 * 1000 * densityAt(r - 0.5);
        pull.push((G * mass) / (r * 1000) ** 2);
    }
    const press = new Array<number>(RADIUS + 1).fill(0);
    for (let r = RADIUS - 1; r >= 0; r--) press[r] = press[r + 1] + (densityAt(r + 0.5) * ((pull[r] + pull[r + 1]) / 2) * 1000) / 1e9;
    return { pull, press };
})();
function between(all: number[], r: number) {
    const i = Math.max(0, Math.min(all.length - 2, Math.floor(r)));
    return all[i] + (all[i + 1] - all[i]) * (r - i);
}
/** A value read off some points along a line. */
function readOff(points: [at: number, value: number][], at: number) {
    const i = Math.max(1, points.findIndex(([a]) => a >= at));
    const [[a0, v0], [a1, v1]] = [points[i - 1], points[i]];
    return v0 + (v1 - v0) * Math.max(0, Math.min(1, (at - a0) / (a1 - a0)));
}
const HEAT: [km: number, celsius: number][] = [[0, 15], [4, 66], [12.26, 180], [40, 600], [150, 1350], [410, 1500], [660, 1620], [2600, 2500], [2891, 3700], [5150, 5200], [RADIUS, 5400]];

/** How far below the nearest ground, so far along the way through. */
export const below = (km: number) => Math.min(km, THROUGH - km);
/** (`sea`: it comes out under one) */
export function conditions(km: number, sea = false) {
    const down = Math.max(0, below(km));
    const r = RADIUS - down;
    // (sea water: near freezing all the way down, and a GPa for every hundred kilometres)
    if (sea && inSea(km)) return { pull: between(INSIDE.pull, r), gpa: down * 0.01005, celsius: down < 0.2 ? 15 : 3 };
    return { pull: between(INSIDE.pull, r), gpa: between(INSIDE.press, r), celsius: readOff(HEAT, down) };
}

export const inSea = (km: number) => km >= THROUGH - SEA_KM - 1e-9;

// ---- the fall ----------------------------------------------------------------------------

/** Jumping in, with nothing in the way: how fast, in m/s, by how far from the middle. */
const SPEED = (() => {
    const all = new Array<number>(RADIUS + 1).fill(0);
    let energy = 0;
    for (let r = RADIUS - 1; r >= 0; r--) {
        energy += ((INSIDE.pull[r] + INSIDE.pull[r + 1]) / 2) * 1000;
        all[r] = Math.sqrt(2 * energy);
    }
    return all;
})();
export const speedAt = (km: number) => between(SPEED, RADIUS - Math.max(0, below(km)));
/** Seconds since the jump at every kilometre down to the middle. */
const CLOCK = (() => {
    const all = [0];
    // (the first kilometre from standing still; the rest at the speed there)
    for (let d = 1; d <= RADIUS; d++) all.push(all[d - 1] + 2000 / (SPEED[RADIUS - d + 1] + SPEED[RADIUS - d]));
    return all;
})();
export const FALL_S = CLOCK[RADIUS] * 2;
export const secondsAt = (km: number) => (km <= RADIUS ? between(CLOCK, km) : FALL_S - between(CLOCK, THROUGH - km));
/** How far along, so many seconds after jumping. */
export function fallenAt(seconds: number): number {
    if (seconds > FALL_S / 2) return THROUGH - fallenAt(Math.max(0, FALL_S - seconds));
    const i = Math.max(1, CLOCK.findIndex((s) => s >= seconds));
    const [a, b] = [CLOCK[i - 1], CLOCK[i]];
    const t = Math.max(0, Math.min(1, (seconds - a) / (b - a)));
    // (falling from rest, distance goes as the square of the time)
    return i - 1 + (i === 1 ? t * t : t);
}

// ---- a knock on the ground -----------------------------------------------------------------

/** How fast a knock goes through, in km/s, by how far from the middle: pushing (P), and shaking sideways (S), which a liquid can't do. */
const WAVES: [upTo: number, push: (x: number) => number, shake: (x: number) => number][] = [
    [1221.5, (x) => 11.2622 - 6.364 * x * x, (x) => 3.6678 - 4.4475 * x * x],
    [3480, (x) => 11.0487 - 4.0362 * x + 4.8023 * x ** 2 - 13.5732 * x ** 3, () => 0],
    [3630, (x) => 15.3891 - 5.3181 * x + 5.5242 * x ** 2 - 2.5514 * x ** 3, (x) => 6.9254 + 1.4672 * x - 2.0834 * x ** 2 + 0.9783 * x ** 3],
    [5600, (x) => 24.952 - 40.4673 * x + 51.4832 * x ** 2 - 26.6419 * x ** 3, (x) => 11.1671 - 13.7818 * x + 17.4575 * x ** 2 - 9.2777 * x ** 3],
    [5701, (x) => 29.2766 - 23.6027 * x + 5.5242 * x ** 2 - 2.5514 * x ** 3, (x) => 22.3459 - 17.2473 * x - 2.0834 * x ** 2 + 0.9783 * x ** 3],
    [5771, (x) => 19.0957 - 9.8672 * x, (x) => 9.9839 - 4.9324 * x],
    [5971, (x) => 39.7027 - 32.6166 * x, (x) => 22.3512 - 18.5856 * x],
    [6151, (x) => 20.3926 - 12.2569 * x, (x) => 8.9496 - 4.4597 * x],
    [6346.6, (x) => 4.1875 + 3.9382 * x, (x) => 2.1519 + 2.3481 * x],
    [6356, () => 6.8, () => 3.9],
    [RADIUS, () => 5.8, () => 3.2],
];
export type Wave = "push" | "shake";
/** Seconds for a knock at the ground to get to every kilometre on the way through; Infinity past where it dies. */
const ARRIVES = ([1, 2] as const).map((kind) => {
    const all = [0];
    for (let km = 1; km <= THROUGH; km++) {
        const r = Math.abs(RADIUS - km + 0.5);
        const v = (WAVES.find(([upTo]) => r <= upTo) ?? WAVES[WAVES.length - 1])[kind](r / RADIUS);
        all.push(v > 0 ? all[km - 1] + 1 / v : Infinity);
    }
    return all;
});
export const knockAt = (wave: Wave, km: number) => between(ARRIVES[wave === "push" ? 0 : 1], km);
export const KNOCK_S = ARRIVES[0][THROUGH];
export const SHAKE_DIES_KM = ARRIVES[1].indexOf(Infinity) - 1;
/** How far down it has got, so many seconds after the knock. */
export function knockedTo(wave: Wave, seconds: number) {
    const all = ARRIVES[wave === "push" ? 0 : 1];
    const i = all.findIndex((s) => s > seconds);
    if (i < 0) return THROUGH;
    return Number.isFinite(all[i]) ? i - 1 + (seconds - all[i - 1]) / (all[i] - all[i - 1]) : i - 1;
}

// ---- the other side ----------------------------------------------------------------------

type LatLon = { lat: number; lon: number };
export const otherSide = ({ lat, lon }: LatLon): LatLon => ({ lat: -lat, lon: lon > 0 ? lon - 180 : lon + 180 });

let ground = ""; // (read once: it's looked at a cell at a time)
export function isLand({ lat, lon }: LatLon) {
    if (lat < -84) return true; // (the map stops short of the pole, which is Antarctica's)
    const row = Math.max(0, Math.min(LAND_ROWS - 1, Math.floor((lat + 90) / LAND_STEP)));
    const col = Math.floor((((lon + 180) % 360) + 360) % 360 / LAND_STEP) % LAND_COLS;
    const k = row * LAND_COLS + col;
    ground ||= atob(LAND_MASK);
    return !!(ground.charCodeAt(k >> 3) & (1 << (k & 7)));
}
/** Of all the dry land there is, how much has dry land on the other side too. */
export function landOnBothEnds() {
    let [land, both] = [0, 0];
    for (let lat = -89; lat < 90; lat += LAND_STEP) {
        const wide = Math.cos((lat * Math.PI) / 180);
        for (let lon = -179; lon < 180; lon += LAND_STEP) {
            if (!isLand({ lat, lon })) continue;
            land += wide;
            if (isLand(otherSide({ lat, lon }))) both += wide;
        }
    }
    return both / land;
}
/** Where somewhere is, to end a sentence with: "in the South Pacific", "640 km west of Lima". */
export function whereabouts(p: LatLon) {
    const said = describeLocation(p.lat, p.lon);
    if (!said.startsWith("over ")) return said;
    if (!/ (Atlantic|Pacific|Ocean)$/.test(said)) return `near ${said.slice(5)}`;
    // (far from any town it knows, it takes everywhere for sea)
    if (isLand(p)) return p.lat < -60 ? "in Antarctica" : "on dry land, far from anywhere";
    return `in ${said.slice(5)}`;
}

// ---- the way there -----------------------------------------------------------------------

export type Stop = { km: number; name: string; says: string };
const weight = (km: number) => Math.round((conditions(km).pull / conditions(0).pull) * 100);
const MIDDLE_KMH = Math.round((speedAt(RADIUS) * 3.6) / 1000) * 1000;
const whole = new Intl.NumberFormat("en-US");

const DOWN: Stop[] = [
    { km: 0.116, name: "The deepest platform", says: "The lowest metro station there is, Hongyancun in Chongqing, is this far under its street." },
    { km: 2.2, name: "The deepest caves", says: "Two caves in Georgia go down about this far. It takes days to climb to the bottom of either." },
    { km: 4, name: "The deepest mine", says: "Mponeng, a gold mine in South Africa. The rock is 66 °C, so ice is sent down to keep the people cutting it alive. The gold is in the walls here: move your lamp about." },
    { km: 12.26, name: "The deepest hole", says: "Nobody has ever got farther than this: a hole in the north of Russia, as wide as a dinner plate, that took some twenty years to drill. You've come a five-hundredth of the way to the middle." },
    { km: 40, name: "The end of the crust", says: "Everything anyone ever dug, built or buried is in the part you've just come through. If the Earth were an apple, that was its skin." },
    { km: 150, name: "Where diamonds come from", says: "Most of them grew about here, more than a billion years ago, and were carried up by volcanoes. Move your lamp over the rock, and you'll see some." },
    { km: 700, name: "The last earthquakes", says: "They start as deep as 700 km, and no deeper. Farther down, rock doesn't snap: it creeps, a few centimetres a year." },
    { km: 2891, name: "Rock ends, iron begins", says: `Under you is a ball of liquid iron a little bigger than Mars. Its stirring makes the Earth's magnetic field. The pull is at its strongest here: you'd weigh ${weight(2891) - 100}% more than at home.` },
    { km: 5150, name: "Solid again", says: "It's about as hot as the face of the Sun, and still the iron is solid. The weight of everything above won't let it melt." },
    { km: RADIUS, name: "The middle of the Earth", says: "There's as much of the Earth on every side of you, all pulling, and it cancels out. You weigh nothing. Every way from here is up." },
    { km: THROUGH - 5150, name: "Falling up", says: `If you'd jumped in, you'd have gone through the middle at ${whole.format(MIDDLE_KMH)} km an hour. From here on, the Earth is slowing you down.` },
    { km: THROUGH - 2891, name: "Rock again", says: "Out of the iron and into the mantle, with everything you passed on the way down still to come, the other way round." },
];
/** All there is to pass: from the ground, down through the middle, and out under the sea, or land. */
export const stopsFor = (sea: boolean): Stop[] => [
    { km: 0, name: "", says: "" },
    ...DOWN,
    sea
        ? { km: THROUGH - SEA_KM, name: "The floor of the sea", says: "There's no ground to come out of here. Above you is water, some 4 km of it, and it's black but for the very top." }
        : { km: THROUGH - 40, name: "The other side's crust", says: "Forty kilometres to go. Somebody may be standing right above you, upside down." },
    { km: THROUGH, name: "", says: "" },
];

/** The way is drawn so each stop is as far from the next: `u` counts them, and what's between. */
export function kmAt(stops: Stop[], u: number) {
    const i = Math.max(0, Math.min(stops.length - 2, Math.floor(u)));
    return stops[i].km + (stops[i + 1].km - stops[i].km) * Math.max(0, Math.min(1, u - i));
}
export function placeOf(stops: Stop[], km: number) {
    const i = Math.max(1, stops.findIndex((s) => s.km >= km));
    return i - 1 + Math.max(0, Math.min(1, (km - stops[i - 1].km) / (stops[i].km - stops[i - 1].km)));
}
