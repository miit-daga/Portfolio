import { NextResponse } from "next/server";
import { getLastShipped } from "@/lib/last-shipped";

// (asked at each visit, answered from the kept copy: made with the site, a failure would be kept too)
export const dynamic = "force-dynamic";

/** The newest change to this site (components/ui/last-shipped.tsx). */
export async function GET() {
    try {
        return NextResponse.json(await getLastShipped(), { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
    } catch (error) {
        console.error("Last shipped:", error);
        return NextResponse.json({ error: "Not to be had just now" }, { status: 502 });
    }
}
