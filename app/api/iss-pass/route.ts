import { NextResponse } from "next/server";
import { orbit } from "@/lib/iss-orbit";
import { visiblePasses, type Pass } from "@/lib/iss-pass";
import { placeOf } from "@/lib/visitor-place";

// When the ISS will next be visible where the visitor is (lib/iss-pass.ts),
// for the card beside the Deep Space Network's (components/ui/iss-pass.tsx).
// Where they are: lib/visitor-place.ts. Nothing about the visitor is kept.

export const dynamic = "force-dynamic";

export type IssPassReply = { city: string | null; passes: Pass[]; located: boolean };

export async function GET(req: Request) {
    const place = placeOf(req);
    const headers = { "Cache-Control": "private, max-age=600" };
    if (!place) return NextResponse.json({ city: null, passes: [], located: false } satisfies IssPassReply, { headers });
    const tle = await orbit();
    if (!tle) return NextResponse.json({ error: "No orbit data just now." }, { status: 503 });
    return NextResponse.json({ city: place.city, passes: visiblePasses(tle, place.lat, place.lon), located: true } satisfies IssPassReply, { headers });
}
