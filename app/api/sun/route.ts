import { NextResponse } from "next/server";
import { Partly, kept } from "@/lib/kept";
import { VIEWS } from "@/lib/sun-views";

// The Sun, today, for the card in the contact section (components/ui/sun-today.tsx):
// when NASA's Solar Dynamics Observatory last updated its latest pictures (they
// load straight from NASA; this only says how old they are, since SDO's feed
// can fall behind), and the week's solar flares from NOAA's GOES satellites.
// Worked out at most every 10 minutes, and kept for every instance (lib/kept.ts).

export const dynamic = "force-dynamic";

const SDO = "https://sdo.gsfc.nasa.gov/assets/img/latest/";
const FLARES = "https://services.swpc.noaa.gov/json/goes/primary/xray-flares-7-day.json";

type Flare = { begin_time: string; max_time: string; max_class: string };
export type SunNow = {
    images: { id: string; url: string; at: number | null }[];
    latestFlare: { cls: string; at: string } | null;
    strongestFlare: { cls: string; at: string } | null;
    /** The latest of class M or X, the ones that disturb radio on Earth (ui/low-power.tsx) */
    strongFlare: { cls: string; at: string } | null;
    flaresThisWeek: number | null;
};

/** A flare class as a number, for comparing: B1 < C1 < M1 < X1, each ten times the last. */
const strength = (cls: string) => {
    const m = /^([ABCMX])(\d+(?:\.\d+)?)/.exec(cls);
    return m ? 10 ** "ABCMX".indexOf(m[1]) * Number(m[2]) : 0;
};

async function build(): Promise<SunNow> {
    const [images, flares] = await Promise.all([
        Promise.all(
            VIEWS.map(async (v) => {
                const url = `${SDO}latest_512_${v.id}.jpg`;
                try {
                    const r = await fetch(url, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(6000) });
                    const lm = r.headers.get("last-modified");
                    return { id: v.id, url, at: lm ? Date.parse(lm) : null };
                } catch {
                    return { id: v.id, url, at: null };
                }
            }),
        ),
        fetch(FLARES, { cache: "no-store", signal: AbortSignal.timeout(6000) })
            .then((r) => (r.ok ? (r.json() as Promise<Flare[]>) : null))
            .catch(() => null),
    ]);
    // (C-class and up: the ones worth a mention)
    const notable = (flares ?? []).filter((f) => f.max_class && strength(f.max_class) >= 100);
    const newestFirst = [...notable].sort((a, b) => b.max_time.localeCompare(a.max_time));
    const strongest = [...notable].sort((a, b) => strength(b.max_class) - strength(a.max_class))[0];
    const told = (f: Flare | undefined) => (f ? { cls: f.max_class, at: f.max_time } : null);
    const v: SunNow = {
        images,
        latestFlare: told(newestFirst[0]),
        strongestFlare: told(strongest),
        strongFlare: told(newestFirst.find((f) => strength(f.max_class) >= 1000)),
        flaresThisWeek: flares ? notable.length : null,
    };
    if (!flares || images.some((i) => i.at === null)) throw new Partly(v);
    return v;
}

// (with NASA or NOAA failing, the last full answer serves for up to forty
// minutes: as old as the edge may serve one, by the header below)
const today = kept("sun", build, { every: 600, spare: 2400, rest: 60 });

export async function GET() {
    let v: SunNow;
    try {
        v = await today("");
    } catch (error) {
        if (!(error instanceof Partly)) throw error;
        v = error.value as SunNow;
    }
    return NextResponse.json(v, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800" } });
}
