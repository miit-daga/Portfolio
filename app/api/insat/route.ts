import { NextResponse } from "next/server";
import { kept } from "@/lib/kept";
import { dayKey } from "@/lib/utils";

// The newest image from INSAT-3DS, ISRO's weather satellite over the Indian
// Ocean, for the contact globe's Kolkata close-up (signal-globe.tsx).
//
// MOSDAC (ISRO's satellite data centre) lists its gallery through a small
// endpoint that does not allow calls from other sites, so the browser asks
// here and this asks MOSDAC. The image itself loads straight from MOSDAC.
// A new one lands every 30 minutes; the answer is cached for 10.

export const dynamic = "force-dynamic";

const LIST = "https://mosdac.gov.in/gallery/getImage.php";
const LOOK = "https://mosdac.gov.in/look/";
// Full disk colour composite: two visible channels and thermal infrared
const PRODUCT = "3SIMG_*_L1B_STD_RGB_V*.jpg";

async function newest(day: Date): Promise<string | null> {
    const res = await fetch(LIST, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prod: PRODUCT, st_date: dayKey(day), count: 1 }),
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`MOSDAC ${res.status}`);
    const [files] = (await res.json()) as [string, string];
    if (!files || files === "na" || files.startsWith("<")) return null;
    return files.split(",").pop() ?? null;
}

const NONE = "no image yet";

async function latest(): Promise<{ url: string; time: string }> {
    // Just after midnight UTC the day's first image may not be out yet
    const file = (await newest(new Date())) ?? (await newest(new Date(Date.now() - 86400000)));
    if (!file) throw new Error(NONE);
    // 3SIMG_23SEP2026_0900_... : the scan's start, in UTC
    const m = file.match(/3SIMG_(\d{2})([A-Z]{3})(\d{4})_(\d{2})(\d{2})/);
    const months = "JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC";
    // (the picture is labelled with its time: without one, better none than a made-up "now")
    if (!m) throw new Error(NONE);
    const time = new Date(Date.UTC(+m[3], months.indexOf(m[2]) / 3, +m[1], +m[4], +m[5])).toISOString();
    return { url: LOOK + file, time };
}

// (kept ten minutes. MOSDAC down: the last image, for up to an hour, and not
// asked again for a minute)
const image = kept("insat", latest, { every: 600, spare: 3600, rest: 60 });

export async function GET() {
    try {
        return NextResponse.json(await image(""), { headers: { "Cache-Control": "public, s-maxage=600" } });
    } catch (error) {
        if (error instanceof Error && error.message === NONE) return NextResponse.json({ error: "No image yet." }, { status: 404 });
        console.error("INSAT lookup failed:", error);
        return NextResponse.json({ error: "Could not reach MOSDAC." }, { status: 502 });
    }
}
