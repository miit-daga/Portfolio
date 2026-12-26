import { NextResponse } from "next/server";
import { brake } from "@/lib/guard";
import { placeOf } from "@/lib/visitor-place";

// For the page that shows how far it came (app/journey): where the visitor is, about, and
// a reply that has to be made afresh, so that going for it can be timed. The host labels
// it with where it was made (x-vercel-id).

export const dynamic = "force-dynamic";

export function GET(req: Request) {
    if (brake(req, "journey", 90, 60)) return NextResponse.json({ error: "Easy there." }, { status: 429 });
    return NextResponse.json(placeOf(req), { headers: { "Cache-Control": "no-store" } });
}
