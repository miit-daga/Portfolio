import { NextResponse } from "next/server";
import { brake, limited, readJson, refuseUnlessAdmin } from "@/lib/guard";
import { MAIL_ID, MAX_NAME, MAX_TEXT, hasArrived, isDestination, newId, readKept, travelMs, type Destination, type Inbox, type Kept, type Mail } from "@/lib/light-mail";
import { placesAt } from "@/lib/light-reach";
import { hasKv, kv } from "@/lib/store";
import { cityOf } from "@/lib/visitor-city";
import { hasLink, isCrude, plainText } from "@/lib/words";

// The slowest inbox (app/lightspeed): messages sent to the Moon, a planet, Voyager 1
// or the nearest star, each going at the speed of light over the real distance to where
// it's going (lib/light-reach.ts). Its words are given to nobody until it has arrived.
//
//   GET            where everything is now, what's on its way, and what has arrived
//                  (?m=id: that one too, wherever it is)
//   POST           { text, name, to, id } sends one; the same id and words again, only once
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

// ---- the box -----------------------------------------------------------------------

async function box(): Promise<Kept[]> {
    const flat = await kv<string[]>(["HGETALL", KEY]);
    return (flat ?? []).filter((_, i) => i % 2).flatMap((m) => readKept(m) ?? []);
}

/** What anyone may see of one: not a word before it's there. */
const sealed = (m: Kept, now: number): Mail => ({ ...m, text: hasArrived(m, now) ? m.text : null });

const say = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(req: Request) {
    if (brake(req, "light-mail", 60, 60)) return say("Easy there.", 429);
    const now = Date.now();
    let all: Kept[] = [];
    try {
        if (hasKv()) all = await box();
    } catch (error) {
        console.error("Light mail read failed:", error);
        return say("The dish isn't answering just now.", 502);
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

function readMail(body: unknown): { id: string; text: string; name: string; to: Destination } | string {
    const b = (body ?? {}) as Record<string, unknown>;
    const text = plainText(b.text, MAX_TEXT);
    const name = plainText(b.name, MAX_NAME) || "someone";
    if (!text) return "Write something first.";
    if (!isDestination(b.to)) return "Where to?";
    if (isCrude(`${name} ${text}`)) return "That one didn't make it past the filter.";
    if (hasLink(`${name} ${text}`)) return "No links, please: words only.";
    return { id: typeof b.id === "string" && MAIL_ID.test(b.id) ? b.id : newId(), text, name, to: b.to };
}

export async function POST(req: Request) {
    if (!hasKv()) return say("The transmitter is off here.", 503);
    const mail = readMail(await readJson(req, 4_000));
    if (typeof mail === "string") return say(mail, 400);
    // (the box is fetched while the sender is counted: one trip to the store fewer)
    const reading = box();
    reading.catch(() => {}); // (dealt with below, where it's waited for)
    if (await limited(req, "light-mail", PER_DAY, 86_400)) {
        // (one that got through, sent again because the reply was lost, isn't another one)
        const raw = await kv<string | null>(["HGET", KEY, mail.id]).catch(() => null);
        const gone = raw ? readKept(raw) : null;
        return gone?.text === mail.text ? NextResponse.json({ mail: gone }) : say(`That's ${PER_DAY} for today. The dish needs to cool down.`, 429);
    }
    try {
        const all = await reading;
        const at = Date.now();
        const there = all.find((m) => m.id === mail.id);
        if (there) return there.text === mail.text ? NextResponse.json({ mail: there }) : say("That one has gone already. Try again?", 409);
        if (all.length - all.filter((m) => hasArrived(m, at)).length >= MAX_TRAVELLING) return say("Too much is on its way already. Try again tomorrow.", 503);
        const kept: Kept = { ...mail, from: cityOf(req), at, arrives: Math.round(at + travelMs(placesAt(new Date(at))[mail.to])) };
        await kv(["HSETNX", KEY, kept.id, JSON.stringify(kept)]);
        await makeRoom(all, at);
        return NextResponse.json({ mail: kept }, { status: 201 });
    } catch (error) {
        console.error("Light mail send failed:", error);
        return say("The transmission failed. Try again?", 502);
    }
}

export async function DELETE(req: Request) {
    if (!hasKv()) return say("Nothing is kept here.", 503);
    const { id, key } = ((await readJson(req, 2_000)) ?? {}) as Record<string, unknown>;
    const refused = await refuseUnlessAdmin(req, key);
    if (refused) return refused;
    if (typeof id !== "string" || !MAIL_ID.test(id)) return say("Which one?", 400);
    try {
        const removed = await kv<number>(["HDEL", KEY, id]);
        return NextResponse.json({ ok: true, removed });
    } catch (error) {
        console.error("Light mail delete failed:", error);
        return say("Could not delete it. Try again?", 502);
    }
}
