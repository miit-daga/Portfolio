import * as A from "astronomy-engine";
import { type Eclipse, type Frame, type Spot } from "@/lib/eclipse-view";

// Eclipses of the Sun, as they'll be from one place on the ground (app/eclipse): when, how
// much of it goes, and where the Moon is against it, minute by minute. Worked out in the
// browser, so the place goes nowhere.

const FRAMES = 121;
const [SUN_KM, MOON_KM] = [695_700, 1737.4];
const RAD = Math.PI / 180;

/** The Sun and the Moon as they are over a place: how the Moon lies against it, straight up being up. */
export function frameAt(t: number, { lat, lon }: Spot): Frame {
    const [o, date] = [new A.Observer(lat, lon, 0), new Date(t)];
    const [sun, moon] = [A.Body.Sun, A.Body.Moon].map((b) => {
        const e = A.Equator(b, date, o, true, true);
        const h = A.Horizon(date, o, e.ra, e.dec);
        return { ...h, size: Math.asin((b === A.Body.Sun ? SUN_KM : MOON_KM) / (e.dist * A.KM_PER_AU)) / RAD };
    });
    const across = ((moon.azimuth - sun.azimuth + 540) % 360) - 180;
    const alt = sun.altitude;
    return { t, x: (across * Math.cos(((alt + moon.altitude) / 2) * RAD)) / sun.size, y: (moon.altitude - alt) / sun.size, m: moon.size / sun.size, alt, az: sun.azimuth };
}

function readOne(e: A.LocalSolarEclipseInfo, at: Spot): Eclipse {
    const [from, to] = [e.partial_begin.time.date.getTime(), e.partial_end.time.date.getTime()];
    const frames = Array.from({ length: FRAMES }, (_, i) => frameAt(from + ((to - from) * i) / (FRAMES - 1), at));
    const whole = e.total_begin && e.total_end ? { from: e.total_begin.time.date.getTime(), to: e.total_end.time.date.getTime() } : null;
    return { kind: e.kind === A.EclipseKind.Total ? "total" : e.kind === A.EclipseKind.Annular ? "ring" : "part", peak: e.peak.time.date.getTime(), covered: e.obscuration, whole, frames };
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
