// How a knock, or an earthquake, goes through the Earth: the Preliminary Reference Earth
// Model's speeds (Dziewonski and Anderson, 1981), and from them how long each kind of wave
// takes to come up again so far away (app/dig, app/quakes).

export const EARTH_KM = 6371;
const CORE_TOP = 3480;
export type Wave = "push" | "shake";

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
    [EARTH_KM, () => 5.8, () => 3.2],
];
/** In km/s, so far from the Earth's middle. */
export function waveSpeed(wave: Wave, r: number) {
    const [, push, shake] = WAVES.find(([upTo]) => r <= upTo) ?? WAVES[WAVES.length - 1];
    return (wave === "push" ? push : shake)(r / EARTH_KM);
}

// ---- across the ground -------------------------------------------------------------------

const SHELL_KM = 12;
type Shell = { /** the time it would take round it at its own speed, by the radian: at its top and its foot */ top: number; foot: number; bend: number };
/** The mantle and the crust in thin shells, from the ground down; in each, the speed goes as a power of the depth, so a ray's way through it is known exactly. */
function shellsOf(wave: Wave): Shell[] {
    const n = Math.round((EARTH_KM - CORE_TOP) / SHELL_KM);
    const at = (i: number) => EARTH_KM - ((EARTH_KM - CORE_TOP) * i) / n;
    return Array.from({ length: n }, (_, i) => {
        const [r2, r1] = [at(i), at(i + 1)];
        const [v2, v1] = [waveSpeed(wave, r2 - 0.01), waveSpeed(wave, r1 + 0.01)];
        return { top: r2 / v2, foot: r1 / v1, bend: 1 - Math.log(v2 / v1) / Math.log(r2 / r1) };
    });
}
/** Where a ray that leaves so steeply comes up again, in degrees, and after how many seconds; null if it goes into the core. */
function follow(shells: Shell[], p: number) {
    let [far, time] = [0, 0];
    for (const { top, foot, bend } of shells) {
        if (top <= p) return { far: (far * 360) / Math.PI, time: time * 2 };
        const turns = foot <= p;
        far += (Math.acos(p / top) - (turns ? 0 : Math.acos(p / foot))) / bend;
        time += (Math.sqrt(top * top - p * p) - (turns ? 0 : Math.sqrt(foot * foot - p * p))) / bend;
        if (turns) return { far: (far * 360) / Math.PI, time: time * 2 };
    }
    return null;
}
/** The first of a wave to come up, at every whole degree away. Past the core's shadow it's what creeps round the core. */
const TABLES = new Map<Wave, number[]>();
function tableOf(wave: Wave) {
    const had = TABLES.get(wave);
    if (had) return had;
    const shells = shellsOf(wave);
    const first = new Array<number>(181).fill(Infinity);
    first[0] = 0;
    const [most, least] = [shells[0].top, shells[shells.length - 1].foot];
    let last = { far: 0, time: 0 };
    for (let i = 1; i <= 4000; i++) {
        const now = follow(shells, most - ((most - least) * i) / 4000);
        if (!now) break;
        for (let d = Math.ceil(Math.min(last.far, now.far)); d <= Math.max(last.far, now.far); d++) {
            const t = last.time + ((now.time - last.time) * (d - last.far)) / (now.far - last.far || 1);
            if (d > 0 && d <= 180) first[d] = Math.min(first[d], t);
        }
        last = now;
    }
    for (let d = 1; d <= 180; d++) if (!Number.isFinite(first[d])) first[d] = first[d - 1] + (least * Math.PI) / 180;
    TABLES.set(wave, first);
    return first;
}
/** Seconds for it to come up so many degrees away, from near the ground. */
export function secondsTo(wave: Wave, degrees: number) {
    const all = tableOf(wave);
    const i = Math.max(0, Math.min(179, Math.floor(degrees)));
    return all[i] + (all[i + 1] - all[i]) * (degrees - i);
}
/** How far it has come up, so many seconds after. */
export function degreesAfter(wave: Wave, seconds: number) {
    const all = tableOf(wave);
    const i = all.findIndex((t) => t > seconds);
    return i < 0 ? 180 : Math.max(0, i - 1 + (seconds - all[i - 1]) / (all[i] - all[i - 1]));
}
