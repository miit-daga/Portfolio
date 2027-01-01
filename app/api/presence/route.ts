import { NextResponse } from "next/server";
import { brake, readJson } from "@/lib/guard";
import { hasKv, kvPipeline } from "@/lib/store";

// Who else is aboard right now, and where on the page (lib/presence.ts): each
// open tab checks in every 20 seconds with a random id of its own and the
// section it's reading, and gets back everyone else seen in the last 45. All
// that's kept is that and the city Vercel places the visitor in (as the
// contact globe uses): no IP, nothing that outlives the visit.
//
// One Redis hash of tab to {section, city, country, time}; a check-in is two
// or three commands. Off the live site (local development) it's kept in
// memory instead, so a test tab never shows up for real visitors.

export const dynamic = "force-dynamic";

const KEY = "presence:v1";
const LIVE_MS = 45_000;
const MAX_TABS = 1000; // aboard at once: past it new ones aren't kept
const SECTIONS = new Set(["hero", "about-me", "workex", "education", "skills-achievements", "projects", "publications", "contact"]);
const MEMORY = process.env.NODE_ENV !== "production" || !hasKv();
const mem = new Map<string, string>();

type Entry = { s: string; c: string | null; k: string | null; t: number };
export type Explorer = { section: string; city: string | null; country: string | null };

function header(req: Request, name: string) {
    const raw = req.headers.get(name);
    if (!raw) return null;
    try {
        return decodeURIComponent(raw).slice(0, 60);
    } catch {
        return raw.slice(0, 60);
    }
}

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

    const section = typeof body?.section === "string" && SECTIONS.has(body.section) ? body.section : "hero";
    const me: Entry = { s: section, c: header(req, "x-vercel-ip-city"), k: header(req, "x-vercel-ip-country"), t: now };
    let all: Record<string, string>;
    try {
        if (MEMORY) {
            mem.set(id, JSON.stringify(me));
            all = Object.fromEntries(mem);
        } else {
            const [, flat] = await kvPipeline<string[]>([
                ["HSET", KEY, id, JSON.stringify(me)],
                ["HGETALL", KEY],
                ["EXPIRE", KEY, 3600],
            ]);
            all = byTab(flat);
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
