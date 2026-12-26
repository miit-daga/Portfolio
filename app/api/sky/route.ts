import { NextResponse } from "next/server";
import { brake } from "@/lib/guard";
import { orbit } from "@/lib/iss-orbit";
import { trackOver } from "@/lib/iss-pass";
import { skyOver } from "@/lib/sky-over";
import type { SkyNow } from "@/lib/telescope";
import { placeOf } from "@/lib/visitor-place";

// The sky over a visitor just now (app/sky): how the stars are turned, where the planets
// are among them, and the Space Station's way for the next quarter of an hour. Worked out
// here, so the page needn't carry the ephemeris; it does the turning itself from then on.

export const dynamic = "force-dynamic";

// (for someone nobody can place: the sky over the site's own home)
const HOME = { lat: 22.57, lon: 88.36, city: null };
const EVERY = 15_000;
const TRACK = 61;

export async function GET(req: Request) {
    if (brake(req, "sky", 60, 60)) return NextResponse.json({ error: "Easy there." }, { status: 429 });
    const place = placeOf(req) ?? HOME;
    const at = new Date();
    const tle = await orbit();
    const sky: SkyNow = {
        ...skyOver(at, place),
        city: place.city,
        iss: tle && { every: EVERY, track: trackOver(tle, place, at.getTime(), EVERY, TRACK) },
    };
    return NextResponse.json(sky, { headers: { "Cache-Control": "private, max-age=60" } });
}
