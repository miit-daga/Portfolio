import { NextResponse } from "next/server";
import * as A from "astronomy-engine";
import { brake } from "@/lib/guard";
import { orbit } from "@/lib/iss-orbit";
import { trackOver } from "@/lib/iss-pass";
import { BODIES, type Body, type BodyName, type SkyNow, type Turn } from "@/lib/telescope";
import { placeOf } from "@/lib/visitor-place";

// The sky over a visitor just now (app/sky): how the stars are turned, where the planets
// are among them, and the Space Station's way for the next quarter of an hour. Worked out
// here, so the page needn't carry the ephemeris; it does the turning itself from then on.

export const dynamic = "force-dynamic";

// (for someone nobody can place: the sky over the site's own home)
const HOME = { lat: 22.57, lon: 88.36, city: null };
const EVERY = 15_000;
const TRACK = 61;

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

export async function GET(req: Request) {
    if (brake(req, "sky", 60, 60)) return NextResponse.json({ error: "Easy there." }, { status: 429 });
    const place = placeOf(req) ?? HOME;
    const at = new Date();
    const here = new A.Observer(place.lat, place.lon, 0);
    const tle = await orbit();
    const sky: SkyNow = {
        at: at.getTime(),
        city: place.city,
        turn: turnOver(at, here),
        bodies: BODIES.map((b) => bodyOver(b, at, here)),
        iss: tle && { every: EVERY, track: trackOver(tle, place, at.getTime(), EVERY, TRACK) },
    };
    return NextResponse.json(sky, { headers: { "Cache-Control": "private, max-age=60" } });
}
