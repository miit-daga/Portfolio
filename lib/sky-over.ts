import * as A from "astronomy-engine";
import { BODIES, type Body, type BodyName, type SkyNow, type Turn } from "@/lib/telescope";

// The sky over a place at a time, worked out: how the stars are turned, and where the Sun,
// the Moon and the planets are among them. On the server for now (app/api/sky); in the
// visitor's own browser for the day they were born (app/birthday).

function turnOver(at: Date, here: A.Observer): Turn {
    const r = A.Rotation_EQJ_HOR(at, here).rot;
    const [north, west, up] = [0, 1, 2].map((k): [number, number, number] => [r[0][k], r[1][k], r[2][k]]);
    return [[-west[0], -west[1], -west[2]], north, up];
}

function bodyOver(name: BodyName, at: Date, here: A.Observer): Body {
    const body = A.Body[name];
    const where = (t: Date) => A.Equator(body, t, here, false, true);
    const [now, then] = [where(at), where(new Date(at.getTime() + 86_400_000))];
    return {
        name,
        now: [now.ra * 15, now.dec],
        later: [then.ra * 15, then.dec],
        km: now.dist * A.KM_PER_AU,
        lit: name === "Sun" ? 1 : A.Illumination(body, at).phase_fraction,
        among: A.Constellation(now.ra, now.dec).name,
    };
}

export function skyOver(at: Date, { lat, lon }: { lat: number; lon: number }): Pick<SkyNow, "at" | "turn" | "bodies"> {
    const here = new A.Observer(lat, lon, 0);
    return { at: at.getTime(), turn: turnOver(at, here), bodies: BODIES.map((b) => bodyOver(b, at, here)) };
}
