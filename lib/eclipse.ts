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
    const frames = Array.from({ length: FRAMES }, (_, i) => frameAt(from + ((to - from) * i) / (FRAMES - 1), at));
    const whole = e.total_begin && e.total_end ? { from: e.total_begin.time.date.getTime(), to: e.total_end.time.date.getTime() } : null;
    return { of: "sun", kind: e.kind === A.EclipseKind.Total ? "total" : e.kind === A.EclipseKind.Annular ? "ring" : "part", peak: e.peak.time.date.getTime(), covered: e.obscuration, whole, frames };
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
/** The year of the next total one there; null if there's none for centuries. It takes a while, so it stops for breath, and when `on` says so. */
export async function nextTotal(at: Spot, from: Date, on: () => boolean): Promise<number | null> {
    const o = new A.Observer(at.lat, at.lon, 0);
    let e = A.SearchLocalSolarEclipse(from, o);
    for (let i = 1; on(); i++) {
        const year = e.peak.time.date.getUTCFullYear();
        if (e.kind === A.EclipseKind.Total && e.peak.altitude > 0) return year;
        if (year > from.getUTCFullYear() + PATIENCE_YEARS) return null;
        e = A.NextLocalSolarEclipse(e.peak.time, o);
        if (i % 4 === 0) await new Promise((r) => setTimeout(r));
    }
    return null;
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
    const frames = Array.from({ length: FRAMES }, (_, i) => shadowAt(peak - side + (2 * side * i) / (FRAMES - 1), at));
    return { of: "moon", kind: e.kind === A.EclipseKind.Total ? "total" : "part", peak, covered: coveredAt(shadowAt(peak, at)), whole: dark ? { from: peak - dark, to: peak + dark } : null, frames };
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
