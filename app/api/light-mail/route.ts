import { NextResponse } from "next/server";
import * as A from "astronomy-engine";
import { brake, limited, readJson, refuseUnlessAdmin } from "@/lib/guard";
import { AU_KM, MAX_NAME, MAX_TEXT, PROXIMA_KM, hasArrived, isDestination, travelMs, type Destination, type Inbox, type Mail, type Places } from "@/lib/light-mail";
import { hasKv, kv, kvPipeline } from "@/lib/store";
import { hasLink, isCrude, plainText } from "@/lib/words";

// The slowest inbox (app/lightspeed): messages sent to the Moon, a planet, Voyager 1
// or the nearest star, each going at the speed of light over the real distance at
// the moment it was sent. Its words are given to nobody until it has arrived.
//
//   GET            where everything is now, what's on its way, and what has arrived
//                  (?m=id: that one too, wherever it is)
//   POST           { text, name, to } sends one
//   DELETE         { id, key } takes one out: the admin key, as for the guestbook
//
// Kept in one Redis hash, light-mail:v1, a field for each. The newest few hundred
// arrivals stay; the ones for the star, until they're there (4.2 years).

export const dynamic = "force-dynamic";

const KEY = "light-mail:v1";
const PER_DAY = 5;
const SHOWN = 40; // arrivals listed
const KEEP_ARRIVED = 300;
const MAX_TRAVELLING = 1500;

type Kept = Omit<Mail, "text"> & { text: string };

// ---- how far everything is ---------------------------------------------------------

// Voyager 1 goes straight on, 3.565 AU a year, one way; its place on 26 December 2026
// is NASA's (JPL Horizons), and good to a small part of an AU for years either side
const VOYAGER = { on: Date.UTC(2026, 11, 26), au: 172.76, perYear: 3.565, lon: 256.79, lat: 35.16 };
function voyagerKm(now: Date) {
    const r = VOYAGER.au + ((now.getTime() - VOYAGER.on) / (365.25 * 86_400_000)) * VOYAGER.perYear;
    const [lo, la] = [VOYAGER.lon, VOYAGER.lat].map((d) => (d * Math.PI) / 180);
    const { vec: e } = A.Ecliptic(A.HelioVector(A.Body.Earth, now));
    return Math.hypot(r * Math.cos(la) * Math.cos(lo) - e.x, r * Math.cos(la) * Math.sin(lo) - e.y, r * Math.sin(la) - e.z) * AU_KM;
}
function placesAt(now: Date): Places {
    const km = (b: A.Body) => A.GeoVector(b, now, true).Length() * AU_KM;
    return {
        moon: km(A.Body.Moon),
        mercury: km(A.Body.Mercury),
        venus: km(A.Body.Venus),
        mars: km(A.Body.Mars),
        jupiter: km(A.Body.Jupiter),
        saturn: km(A.Body.Saturn),
        uranus: km(A.Body.Uranus),
        neptune: km(A.Body.Neptune),
        pluto: km(A.Body.Pluto),
        voyager: voyagerKm(now),
        proxima: PROXIMA_KM,
    };
}

// ---- the box -----------------------------------------------------------------------

async function box(): Promise<Kept[]> {
    const flat = await kv<string[]>(["HGETALL", KEY]);
    const out: Kept[] = [];
    for (let i = 1; flat && i < flat.length; i += 2) {
        try {
            out.push(JSON.parse(flat[i]) as Kept);
        } catch {
            /* skip a damaged one */
        }
    }
    return out;
}
/** What anyone may see of one: not a word before it's there. */
const sealed = (m: Kept, now: number): Mail => ({ ...m, text: hasArrived(m, now) ? m.text : null });

function cityOf(req: Request) {
    const raw = req.headers.get("x-vercel-ip-city");
    if (!raw) return null;
    try {
        return plainText(decodeURIComponent(raw), 40) || null;
    } catch {
        return null;
    }
}

const say = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(req: Request) {
    if (brake(req, "light-mail", 60, 60)) return say("Easy there.", 429);
    const now = Date.now();
    let all: Kept[] = [];
    try {
        if (hasKv()) all = await box();
    } catch (error) {
        console.error("Light mail read failed:", error);
    }
    const mail = all.map((m) => sealed(m, now));
    const asked = new URL(req.url).searchParams.get("m");
    // (the newest of each, and the one asked for)
    const some = (list: Mail[], most: number) => list.filter((m, i) => i < most || m.id === asked);
    return NextResponse.json(
        {
            now,
            places: placesAt(new Date(now)),
            travelling: some(mail.filter((m) => !hasArrived(m, now)).sort((a, b) => b.at - a.at), 200),
            arrived: some(mail.filter((m) => hasArrived(m, now)).sort((a, b) => b.arrives - a.arrives), SHOWN),
            sent: mail.length,
        } satisfies Inbox,
        { headers: { "Cache-Control": "no-store" } },
    );
}

/** Room for one more: the oldest arrivals go first; the ones on their way never do. */
async function makeRoom(all: Kept[], now: number) {
    const old = all.filter((m) => hasArrived(m, now)).sort((a, b) => b.arrives - a.arrives).slice(KEEP_ARRIVED);
    if (old.length) await kv(["HDEL", KEY, ...old.map((m) => m.id)]);
}

function readMail(body: unknown): { text: string; name: string; to: Destination } | string {
    const b = (body ?? {}) as Record<string, unknown>;
    const text = plainText(b.text, MAX_TEXT);
    const name = plainText(b.name, MAX_NAME) || "someone";
    if (!text) return "Write something first.";
    if (!isDestination(b.to)) return "Where to?";
    if (isCrude(`${name} ${text}`)) return "That one didn't make it past the filter.";
    if (hasLink(`${name} ${text}`)) return "No links, please: words only.";
    return { text, name, to: b.to };
}

export async function POST(req: Request) {
    if (!hasKv()) return say("The transmitter is off here.", 503);
    const mail = readMail(await readJson(req, 4_000));
    if (typeof mail === "string") return say(mail, 400);
    if (await limited(req, "light-mail", PER_DAY, 86_400)) return say(`That's ${PER_DAY} for today. The dish needs to cool down.`, 429);
    try {
        const all = await box();
        const at = Date.now();
        if (all.length - all.filter((m) => hasArrived(m, at)).length >= MAX_TRAVELLING) return say("Too much is on its way already. Try again tomorrow.", 503);
        const kept: Kept = { id: crypto.randomUUID().slice(0, 8), ...mail, from: cityOf(req), at, arrives: Math.round(at + travelMs(placesAt(new Date(at))[mail.to])) };
        await kvPipeline([["HSET", KEY, kept.id, JSON.stringify(kept)]]);
        await makeRoom(all, at);
        return NextResponse.json({ mail: kept }, { status: 201 });
    } catch (error) {
        console.error("Light mail send failed:", error);
        return say("The transmission failed. Try again?", 502);
    }
}

export async function DELETE(req: Request) {
    if (!hasKv()) return say("Nothing is kept here.", 503);
    const { id, key } = ((await readJson(req, 2_000)) ?? {}) as { id?: unknown; key?: unknown };
    const refused = await refuseUnlessAdmin(req, key);
    if (refused) return refused;
    if (typeof id !== "string" || !/^[a-f0-9]{8}$/.test(id)) return say("Which one?", 400);
    const removed = await kv<number>(["HDEL", KEY, id]);
    return NextResponse.json({ ok: true, removed });
}
