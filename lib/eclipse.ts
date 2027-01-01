import * as A from "astronomy-engine";
import { coveredAt, type Eclipse, type Frame, type Spot } from "@/lib/eclipse-view";

// Eclipses of the Sun and the Moon, as they'll be from one place on the ground
// (app/eclipse): when, how much goes, and what covers it, minute by minute. Worked out in
// the browser, so the place goes nowhere.

const FRAMES = 121;
/** The Sun's and the Moon's radii. */
export const [SUN_KM, MOON_KM] = [695_700, 1737.4];
const RAD = Math.PI / 180;

type Way = { azimuth: number; altitude: number };
/** How far one thing in the sky is from another, to the right and up, in degrees: right even straight overhead, where a compass spins. */
function offset(from: Way, to: Way) {
    const [a, h, b, k] = [from.azimuth, from.altitude, to.azimuth, to.altitude].map((v) => v * RAD);
    const turn = b - a;
    return { x: (Math.cos(k) * Math.sin(turn)) / RAD, y: (Math.sin(k) * Math.cos(h) - Math.cos(k) * Math.sin(h) * Math.cos(turn)) / RAD };
}

/** An eclipse's minute-by-minute pictures, made when first looked at: of the ten found, one is shown. */
function withFrames(about: Omit<Eclipse, "frames">, frameOf: (i: number) => Frame): Eclipse {
    let made: Frame[] | undefined;
    return {
        ...about,
        get frames() {
            return (made ??= Array.from({ length: FRAMES }, (_, i) => frameOf(i)));
        },
    };
}

/** The Sun and the Moon as they are over a place: how the Moon lies against it, straight up being up. */
export function frameAt(t: number, { lat, lon }: Spot): Frame {
    const [o, date] = [new A.Observer(lat, lon, 0), new Date(t)];
    const [sun, moon] = [A.Body.Sun, A.Body.Moon].map((b) => {
        const e = A.Equator(b, date, o, true, true);
        const h = A.Horizon(date, o, e.ra, e.dec);
        return { ...h, size: Math.asin((b === A.Body.Sun ? SUN_KM : MOON_KM) / (e.dist * A.KM_PER_AU)) / RAD };
    });
    const { x, y } = offset(sun, moon);
    return { t, x: x / sun.size, y: y / sun.size, m: moon.size / sun.size, alt: sun.altitude, az: sun.azimuth };
}

function readOne(e: A.LocalSolarEclipseInfo, at: Spot): Eclipse {
    const [from, to] = [e.partial_begin.time.date.getTime(), e.partial_end.time.date.getTime()];
    const whole = e.total_begin && e.total_end ? { from: e.total_begin.time.date.getTime(), to: e.total_end.time.date.getTime() } : null;
    return withFrames({ of: "sun", kind: e.kind === A.EclipseKind.Total ? "total" : e.kind === A.EclipseKind.Annular ? "ring" : "part", peak: e.peak.time.date.getTime(), covered: e.obscuration, whole }, (i) => frameAt(from + ((to - from) * i) / (FRAMES - 1), at));
}

/** The next few that can be seen from there, with the Sun up at its deepest. */
export function nextOver(at: Spot, from: Date, many = 5): Eclipse[] {
    const o = new A.Observer(at.lat, at.lon, 0);
    const all: Eclipse[] = [];
    let e = A.SearchLocalSolarEclipse(from, o);
    for (let i = 0; i < 40 && all.length < many; i++) {
        if (e.peak.altitude > 0 && e.obscuration > 0.005) all.push(readOne(e, at));
        e = A.NextLocalSolarEclipse(e.peak.time, o);
    }
    return all;
}

const PATIENCE_YEARS = 900;

// Searching for every eclipse there is to be seen takes the better part of a second, and
// nearly all of them can be ruled out for much less: a total one needs a new moon near where
// the paths cross, a Moon big enough to hide the Sun, and its shadow passing over the place.

const DAY = 86_400_000;
const J2000 = 2_451_545;

/** When the `k`th new moon after January 2000 is, if the whole Sun can go anywhere on Earth at it (Meeus, chapters 49 and 54). In days from J2000. */
function darkMoon(k: number): number | null {
    const T = k / 1236.85;
    const F = (160.7108 + 390.67050284 * k - 0.0016118 * T * T) * RAD;
    if (Math.abs(Math.sin(F)) > 0.37) return null; // too far from where the paths cross for any eclipse
    const M = (2.5534 + 29.1053567 * k - 0.0000014 * T * T) * RAD;
    const N = (201.5643 + 385.81693528 * k + 0.0107582 * T * T) * RAD; // (the Moon's own M)
    const node = (124.7746 - 1.56375588 * k + 0.0020672 * T * T) * RAD;
    const E = 1 - 0.002516 * T;
    // how wide the core of the shadow isn't: well over none, and it ends short of the ground, a ring
    const u = 0.0059 + 0.0046 * E * Math.cos(M) - 0.0182 * Math.cos(N) + 0.0004 * Math.cos(2 * N) - 0.0005 * Math.cos(M + N);
    if (u > 0.01) return null;
    const F1 = F - 0.02665 * RAD * Math.sin(node);
    // and how far from the Earth's middle the shadow goes by, in Earth radii: past 1, it misses
    const P = 0.207 * E * Math.sin(M) + 0.0024 * E * Math.sin(2 * M) - 0.0392 * Math.sin(N) + 0.0116 * Math.sin(2 * N) - 0.0073 * E * Math.sin(N + M) + 0.0067 * E * Math.sin(N - M) + 0.0118 * Math.sin(2 * F1);
    const Q = 5.2207 - 0.0048 * E * Math.cos(M) + 0.002 * E * Math.cos(2 * M) - 0.3299 * Math.cos(N) - 0.006 * E * Math.cos(N + M) + 0.0041 * E * Math.cos(N - M);
    if (Math.abs((P * Math.cos(F1) + Q * Math.sin(F1)) * (1 - 0.0048 * Math.abs(Math.cos(F1)))) > 1.1) return null;
    const jde = 2_451_550.09766 + 29.530588861 * k + 0.00015437 * T * T;
    return jde - J2000 - 0.4075 * Math.sin(N) + 0.1721 * E * Math.sin(M) + 0.0161 * Math.sin(2 * N) - 0.0097 * Math.sin(2 * F1) + 0.0073 * E * Math.sin(N - M) - 0.005 * E * Math.sin(N + M);
}

/** How the place lies from the middle of the Moon's shadow at a moment: how far off to the side, how wide the core is there (km), and whether it's day. */
function underShadow(time: A.AstroTime, o: A.Observer) {
    const [sun, moon, at] = [A.GeoVector(A.Body.Sun, time, true), A.GeoMoon(time), A.ObserverVector(time, o, false)];
    const [ax, ay, az] = [moon.x - sun.x, moon.y - sun.y, moon.z - sun.z];
    const [px, py, pz] = [at.x - moon.x, at.y - moon.y, at.z - moon.z];
    const u = (ax * px + ay * py + az * pz) / (ax * ax + ay * ay + az * az);
    const off = [u * ax - px, u * ay - py, u * az - pz].map((v) => v * A.KM_PER_AU);
    const height = (at.x * sun.x + at.y * sun.y + at.z * sun.z) / (at.Length() * sun.Length()); // (of the Sun: its sine)
    return { off, core: Math.abs(SUN_KM - (1 + u) * (SUN_KM - MOON_KM)), height };
}

const MINUTE = 1 / 1440;
/** Whether the core of the shadow comes anywhere near the place, by day, around a new moon. */
function passesOver(tt: number, o: A.Observer): boolean {
    let time = A.AstroTime.FromTerrestrialTime(tt);
    let now = underShadow(time, o);
    // (on to where it's nearest, going by how it moves in a minute: three goes are plenty)
    for (let i = 0; i < 3; i++) {
        const way = underShadow(time.AddDays(MINUTE), o).off.map((v, k) => v - now.off[k]);
        const minutes = -(now.off[0] * way[0] + now.off[1] * way[1] + now.off[2] * way[2]) / (way[0] ** 2 + way[1] ** 2 + way[2] ** 2);
        // (nowhere near even at its nearest, or deep in the night: no need to look closer)
        if (i === 0 && (now.height < -0.9 || Math.hypot(...now.off.map((v, k) => v + way[k] * minutes)) > now.core + 2000)) return false;
        time = time.AddDays(Math.max(-180, Math.min(180, minutes)) * MINUTE);
        now = underShadow(time, o);
    }
    return now.height > -0.05 && Math.hypot(...now.off) < now.core + 200; // (200 km to spare)
}

/** The year of the next total one there; null if there's none for centuries. It takes a while, so it stops for breath, and when `on` says so. */
export async function nextTotal(at: Spot, from: Date, on: () => boolean): Promise<number | null> {
    const o = new A.Observer(at.lat, at.lon, 0);
    const limit = from.getUTCFullYear() + PATIENCE_YEARS;
    const end = Date.UTC(limit + 1, 0, 1);
    const noon = Date.UTC(2000, 0, 1, 12);
    const isIt = (e: A.LocalSolarEclipseInfo) => e.kind === A.EclipseKind.Total && e.peak.altitude > 0;
    for (let k = Math.floor((from.getTime() - noon) / DAY / 29.530588861) - 2, looked = 0; on(); k++) {
        const tt = darkMoon(k);
        if (tt === null) continue;
        const ms = noon + tt * DAY;
        if (ms > end) break;
        if (ms < from.getTime() - DAY) continue;
        if (passesOver(tt, o)) {
            // what the full search says of it has the last word
            const e = A.SearchLocalSolarEclipse(new Date(Math.max(from.getTime(), ms - 2 * DAY)), o);
            if (isIt(e) && Math.abs(e.peak.time.date.getTime() - ms) < DAY) return e.peak.time.date.getUTCFullYear();
        }
        if (++looked % 24 === 0) await new Promise((r) => setTimeout(r));
    }
    if (!on()) return null;
    // past the last year: only if the very next one seen from there is total
    const e = A.SearchLocalSolarEclipse(new Date(end), o);
    return isIt(e) ? e.peak.time.date.getUTCFullYear() : null;
}

// ---- the Moon's --------------------------------------------------------------------------

const AIR = 1.02; // the Earth's air makes its shadow a little wider
const EARTH_KM = 6378.14;

/** The Moon and the Earth's shadow, as they are over a place: how the shadow lies on the Moon, straight up being up. (The two are as far off as each other, so where one stands makes no odds to that.) */
export function shadowAt(t: number, { lat, lon }: Spot): Frame {
    const [o, date] = [new A.Observer(lat, lon, 0), new Date(t)];
    const time = A.MakeTime(date);
    const [moon, sun] = [A.GeoVector(A.Body.Moon, time, true), A.GeoVector(A.Body.Sun, time, true)];
    const [far, sunFar] = [moon.Length() * A.KM_PER_AU, sun.Length() * A.KM_PER_AU];
    // how wide they are at the Moon: the core, where the Sun is wholly hidden, and the edge, where it's partly so
    const [sunHalf, lift, moonHalf] = [Math.asin(SUN_KM / sunFar), Math.asin(EARTH_KM / far) + Math.asin(EARTH_KM / sunFar), Math.asin(MOON_KM / far)];
    const place = (v: A.Vector) => {
        const e = A.EquatorFromVector(A.RotateVector(A.Rotation_EQJ_EQD(time), v));
        return A.Horizon(date, o, e.ra, e.dec);
    };
    const [m, s] = [place(moon), place(new A.Vector(-sun.x, -sun.y, -sun.z, time))];
    const { x, y } = offset(m, s);
    const half = moonHalf / RAD;
    const seen = A.Equator(A.Body.Moon, date, o, true, true);
    const at = A.Horizon(date, o, seen.ra, seen.dec);
    // (which way its north is, from a spot a little north of it)
    const north = offset(at, A.Horizon(date, o, seen.ra, seen.dec + 0.2));
    const tilt = Math.atan2(north.x, north.y);
    return { t, tilt, x: x / half, y: y / half, m: (AIR * (lift - sunHalf)) / moonHalf, p: (AIR * (lift + sunHalf)) / moonHalf, alt: at.altitude, az: at.azimuth };
}

function readMoon(e: A.LunarEclipseInfo, at: Spot): Eclipse {
    const peak = e.peak.date.getTime();
    const [side, dark] = [e.sd_partial * 60_000, e.sd_total * 60_000];
    return withFrames({ of: "moon", kind: e.kind === A.EclipseKind.Total ? "total" : "part", peak, covered: coveredAt(shadowAt(peak, at)), whole: dark ? { from: peak - dark, to: peak + dark } : null }, (i) => shadowAt(peak - side + (2 * side * i) / (FRAMES - 1), at));
}
/** The next few of the Moon's that can be seen from there, with the Moon up at its deepest. (The faint ones, where it only grazes the shadow's edge, nobody notices.) */
export function nextMoonOver(at: Spot, from: Date, many = 5): Eclipse[] {
    const all: Eclipse[] = [];
    let e = A.SearchLunarEclipse(from);
    for (let i = 0; i < 60 && all.length < many; i++) {
        if (e.kind !== A.EclipseKind.Penumbral && shadowAt(e.peak.date.getTime(), at).alt > 0) all.push(readMoon(e, at));
        e = A.NextLunarEclipse(e.peak);
    }
    return all;
}
