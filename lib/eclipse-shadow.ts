import * as A from "astronomy-engine";
import { MOON_KM, SUN_KM, frameAt } from "@/lib/eclipse";
import type { Eclipse, Spot } from "@/lib/eclipse-view";
import { dot, placeOf, unit, type Arrow } from "@/lib/globe-view";

// The Moon's shadow on the Earth in an eclipse of the Sun: where its middle falls, minute by
// minute, from when it first touches the ground until it leaves. In half widths of the Earth.

const EARTH_KM = 6378.137;
const [SUN, MOON] = [SUN_KM / EARTH_KM, MOON_KM / EARTH_KM];
const SQUASH = 0.99664719; // the Earth is a little flat at the poles
const [MIN, HOURS, FRAMES] = [60_000, 4, 241];

export type Sky = { sun: Arrow; moon: Arrow };
/** Where the Sun and the Moon are, from the middle of the Earth, turning with it. */
export function skyAt(t: number): Sky {
    const time = A.MakeTime(new Date(t));
    const turn = (A.SiderealTime(time) * Math.PI) / 12;
    const [c, s, k] = [Math.cos(turn), Math.sin(turn), A.KM_PER_AU / EARTH_KM];
    const [sun, moon] = [A.Body.Sun, A.Body.Moon].map((body): Arrow => {
        const v = A.RotateVector(A.Rotation_EQJ_EQD(time), A.GeoVector(body, time, true));
        return [(c * v.x + s * v.y) * k, (c * v.y - s * v.x) * k, v.z * k];
    });
    return { sun, moon };
}

/** The line from the Sun through the Moon: which way it goes, and how near the Earth's middle it passes. */
function line({ sun, moon }: Sky) {
    const way = unit([moon[0] - sun[0], moon[1] - sun[1], moon[2] - sun[2]]);
    const along = -dot(moon, way);
    const near: Arrow = [moon[0] + way[0] * along, moon[1] + way[1] * along, moon[2] + way[2] * along];
    return { way, near, miss: Math.sqrt(dot(near, near)) };
}

export type Middle = Spot & { t: number; /** whether the Moon looks big enough there to hide all of the Sun */ total: boolean };
/** Where the middle of the shadow falls just then; null when it misses the Earth. */
export function middleAt(t: number): Middle | null {
    const { sun, moon } = skyAt(t);
    // (stretched to a ball, where the line meets it is easy; then squashed back)
    const tall = (a: Arrow): Arrow => [a[0], a[1], a[2] / SQUASH];
    const { way, near, miss } = line({ sun: tall(sun), moon: tall(moon) });
    if (miss >= 1) return null;
    const back = Math.sqrt(1 - miss * miss);
    const [x, y, z] = [near[0] - way[0] * back, near[1] - way[1] * back, near[2] - way[2] * back];
    const far = (a: Arrow) => Math.hypot(a[0] - x, a[1] - y, a[2] - z * SQUASH);
    return { ...placeOf([x, y, z / SQUASH]), t, total: MOON / far(moon) > SUN / far(sun) };
}

export type Crossing = {
    /** the whole of it, as it is over the place it was asked for */
    whole: Eclipse;
    /** what the middle passes over; nothing when it misses */
    path: Middle[];
    /** the place it comes nearest to straight on */
    heart: Spot;
};
export function crossingOf(e: Eclipse, at: Spot): Crossing {
    const times = Array.from({ length: HOURS * 60 + 1 }, (_, i) => e.peak + (i * 2 - HOURS * 60) * MIN);
    // (so far from its middle the edge of the shadow reaches, near enough: the Sun's width seen past the Moon's)
    const touches = times.filter((t) => {
        const { sun, moon } = skyAt(t);
        const [m, s] = [Math.sqrt(dot(moon, moon)), Math.sqrt(dot(sun, sun))];
        return line({ sun, moon }).miss < 1 + MOON + (m * (SUN + MOON)) / (s - m);
    });
    const [from, to] = [touches[0], touches[touches.length - 1]];
    const deep = touches.reduce((best, t) => (line(skyAt(t)).miss < line(skyAt(best)).miss ? t : best), from);
    const { near, way, miss } = line(skyAt(deep));
    const back = Math.sqrt(Math.max(0, 1 - miss * miss));
    return {
        whole: { ...e, whole: null, frames: Array.from({ length: FRAMES }, (_, i) => frameAt(from + ((to - from) * i) / (FRAMES - 1), at)) },
        path: touches.flatMap((t) => middleAt(t) ?? []),
        heart: placeOf([near[0] - way[0] * back, near[1] - way[1] * back, near[2] - way[2] * back]),
    };
}
