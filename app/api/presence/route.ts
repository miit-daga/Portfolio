import { NextResponse } from "next/server";
import { brake, readJson } from "@/lib/guard";
import { SECTIONS } from "@/constants/sections";
import { hasKv, kvPipeline } from "@/lib/store";
import { cityOf } from "@/lib/visitor-city";

// Who else is aboard right now, and where on the page (lib/presence.ts): each
// open tab checks in every 20 seconds with a random id of its own and the
// section it's reading, and gets back everyone else seen in the last 45. All
// that's kept is that and the city Vercel places the visitor in (as the
// contact globe uses): no IP, nothing that outlives the visit.
//
// One Redis hash of tab to {section, city, country, time}; a check-in is two
// or three commands, mostly two: the hash's expiry is set afresh now and then,
// not at every ping. Off the live site (local development) it's kept in
// memory instead, so a test tab never shows up for real visitors.

export const dynamic = "force-dynamic";

const KEY = "presence:v1";
const LIVE_MS = 45_000;
const MAX_TABS = 1000; // aboard at once: past it new ones aren't kept
const PLACES = new Set(["hero", ...SECTIONS.map((s) => s.id as string)]);
const MEMORY = process.env.NODE_ENV !== "production" || !hasKv();
const mem = new Map<string, string>();
// (the whole hash goes an hour after its expiry was last set: nothing outlives a visit)
const KEEP_S = 3600;
const RENEW_MS = 10 * 60_000;
let renewed = 0; // when this instance last set it

type Entry = { s: string; c: string | null; k: string | null; t: number };
export type Explorer = { section: string; city: string | null; country: string | null };

/** Redis's flat list of fields and values, by tab. */
const byTab = (flat: string[]): Record<string, string> => Object.fromEntries(flat.flatMap((k, i) => (i % 2 ? [] : [[k, flat[i + 1]]])));

/** A tab as it was stored; null if it's damaged. */
function readEntry(json: string): Entry | null {
    try {
        const e: Partial<Entry> | null = JSON.parse(json);
        return e && typeof e.s === "string" && Number.isFinite(e.t) ? (e as Entry) : null;
    } catch {
        return null;
    }
}

/** Those heard from lately, without anything that tells one tab from another. */
const aboard = (all: Record<string, string>, now: number): Explorer[] =>
    Object.values(all)
        .flatMap((v) => readEntry(v) ?? [])
        .filter((e) => now - e.t <= LIVE_MS)
        .slice(0, 40)
        .map((e) => ({ section: e.s, city: e.c, country: e.k }));

export async function POST(req: Request) {
    // (a tab checks in three times a minute; an office shares one address)
    if (brake(req, "presence", 150, 60)) return NextResponse.json({ explorers: [] }, { status: 429 });
    const body = (await readJson(req, 1_000)) as { id?: unknown; section?: unknown; leave?: unknown } | null | undefined;
    const id = typeof body?.id === "string" && /^[a-z0-9]{8,24}$/.test(body.id) ? body.id : null;
    if (!id) return NextResponse.json({ error: "bad id" }, { status: 400 });
    const now = Date.now();

    // leaving: gone at once, not 45 seconds later
    if (body?.leave) {
        if (MEMORY) mem.delete(id);
        else await kvPipeline([["HDEL", KEY, id]]).catch(() => {});
        return NextResponse.json({ ok: true });
    }

    const section = typeof body?.section === "string" && PLACES.has(body.section) ? body.section : "hero";
    const me: Entry = { s: section, c: cityOf(req), k: req.headers.get("x-vercel-ip-country"), t: now };
    let all: Record<string, string>;
    try {
        if (MEMORY) {
            mem.set(id, JSON.stringify(me));
            all = Object.fromEntries(mem);
        } else {
            const due = now - renewed >= RENEW_MS;
            const [added, flat] = await kvPipeline<unknown>([
                ["HSET", KEY, id, JSON.stringify(me)],
                ["HGETALL", KEY],
                ...(due ? [["EXPIRE", KEY, KEEP_S]] : []),
            ]);
            // (a tab new to the hash may have just made it, and a new one has no expiry yet)
            if (!due && Number(added) > 0) await kvPipeline([["EXPIRE", KEY, KEEP_S]]);
            if (due) renewed = now;
            all = byTab(flat as string[]);
        }
    } catch {
        return NextResponse.json({ explorers: [] });
    }

    const stale = Object.keys(all).filter((k) => now - (readEntry(all[k])?.t ?? 0) > LIVE_MS * 3);
    if (Object.keys(all).length - stale.length > MAX_TABS) stale.push(id);
    // tidy away tabs long gone (closed without saying so)
    if (stale.length) {
        if (MEMORY) stale.forEach((k) => mem.delete(k));
        else kvPipeline([["HDEL", KEY, ...stale]]).catch(() => {});
    }
    delete all[id];
    return NextResponse.json({ explorers: aboard(all, now) }, { headers: { "Cache-Control": "no-store" } });
}

/** Who's aboard, read-only (the terminal's `aboard`): nobody is checked in by asking. */
export async function GET(req: Request) {
    if (brake(req, "aboard", 60, 60)) return NextResponse.json({ explorers: [] }, { status: 429 });
    const now = Date.now();
    let all: Record<string, string> = {};
    try {
        if (MEMORY) all = Object.fromEntries(mem);
        else {
            const [flat] = await kvPipeline<string[]>([["HGETALL", KEY]]);
            all = byTab(flat);
        }
    } catch {
        // not "nobody": the terminal says it couldn't look
        return NextResponse.json({ explorers: [] }, { status: 502 });
    }
    return NextResponse.json({ explorers: aboard(all, now) }, { headers: { "Cache-Control": "no-store" } });
}
