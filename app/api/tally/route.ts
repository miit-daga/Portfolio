import { NextResponse } from "next/server";
import { brake, readJson, refuseUnlessAdmin } from "@/lib/guard";
import { hasKv, kv, kvPipeline, readFile, storeReady, writeFile } from "@/lib/store";

// A tally of the site's analytics events, kept by the site itself, for
// hosting plans where Vercel doesn't keep custom events. lib/track.ts sends
// each event here as well as to Vercel. Counts only, by day: no ids, no IPs
// kept. Stored as tally.json in the guestbook's gist (a PATCH only touches
// the files it names). Read-modify-write, so two events landing together can
// lose one count; fine for a tally.
//
// Saving is held back: GitHub allows only so many edits to a gist in a
// while, and editing on every event once used them all up (which stopped the
// leaderboard saving too). So counts gather in this instance's memory and
// are saved at most every few minutes (a count can be lost if the instance
// is recycled first; fine for a tally), and browsers send a visit's events
// together, once, as they leave.
//
// With Redis (lib/store.ts) each day is a hash, tally:YYYY-MM-DD, and counts
// go straight in with HINCRBY, which can't lose one; nothing is held back.
// Without it, the gist, as above.
//
// POST { events: [{ event, props }] } (or one { event, props }) counts; GET, with the admin key (the same one as
// the guestbook's, GUESTBOOK_ADMIN_KEY) in an x-admin-key header, reads it
// (?days=14: only that many, today counted; all that's kept without it).
// The page for reading it is /stats.

export const dynamic = "force-dynamic";

const FILE = "tally.json";
const KEEP_DAYS = 90;
const MAX_COUNTS = 1500; // different counts in one day

// What may be counted: each event, and which of its props split the count
// (anything else is ignored, so the file can't be filled with junk)
const EVENTS: Record<string, { split?: string[] }> = {
    // what the site is for (components/click-counter.tsx)
    resume_open: { split: ["from"] },
    resume_download: { split: ["from"] },
    email_click: { split: ["from"] },
    profile_link: { split: ["to"] },
    project_link: { split: ["project"] },
    paper_link: { split: ["paper"] },
    brief_link: { split: ["from"] },
    lightspeed_link: { split: ["from"] },
    record_link: { split: ["from"] },
    star_link: { split: ["from"] },
    dot_link: { split: ["from"] },
    future_link: { split: ["from"] },
    eclipse_link: { split: ["from"] },
    dig_link: { split: ["from"] },
    drawing_link: { split: ["from"] },
    neighbourhood_link: { split: ["from"] },
    journey_link: { split: ["from"] },
    birthday_link: { split: ["from"] },
    break_link: { split: ["from"] },
    up_link: { split: ["from"] },
    quakes_link: { split: ["from"] },
    password_link: { split: ["from"] },
    bugs_link: { split: ["from"] },
    isro_link: { split: ["from"] },
    time_machine_link: { split: ["from"] },
    log_link: { split: ["from"] },
    status_link: { split: ["from"] },
    upstream_pick: { split: ["project"] },
    mission_control_fly: { split: ["to"] },
    // things to try
    quick_seed_run: {},
    mission_control_ask: {},
    low_power: { split: ["why"] },
    // the arcade
    arcade_link: { split: ["from"] },
    arcade_game_open: { split: ["game"] },
    asteroid_run_over: {},
    free_flight_over: {},
    ring_race_finish: { split: ["course"] },
    flight_place_found: { split: ["place"] },
    own_mission_shared: {},
    stack_station_over: {},
    gravity_assist_arrived: { split: ["mission"] },
    gravity_assist_daily: {},
};
const VALUE = /^[a-z0-9-]{1,24}$/i;

type Tally = { days: Record<string, Record<string, number>> };

const MEMORY = process.env.NODE_ENV !== "production" && process.env.LEADERBOARD_MEMORY === "1";
let memory: Tally = { days: {} };

const dayKey = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);

async function read(back = KEEP_DAYS): Promise<Tally> {
    if (MEMORY) return structuredClone(memory);
    if (hasKv()) {
        const days = Array.from({ length: back }, (_, i) => dayKey(i));
        const rows = await kvPipeline<string[]>(days.map((d) => ["HGETALL", `tally:${d}`]));
        const out: Tally = { days: {} };
        rows.forEach((flat, i) => {
            if (!flat?.length) return;
            const counts: Record<string, number> = {};
            for (let k = 0; k < flat.length; k += 2) counts[flat[k]] = Number(flat[k + 1]);
            out.days[days[i]] = counts;
        });
        return out;
    }
    // (a failed read throws: taken for an empty tally, the next save would wipe the file)
    const raw = await readFile(FILE);
    try {
        const parsed = JSON.parse(raw || "{}");
        return { days: parsed?.days && typeof parsed.days === "object" ? parsed.days : {} };
    } catch {
        return { days: {} };
    }
}
async function write(t: Tally) {
    if (MEMORY) {
        memory = structuredClone(t);
        return;
    }
    await writeFile(FILE, JSON.stringify(t));
}

// Counts waiting to be saved, by day, and when this instance last saved
const pending: Record<string, Record<string, number>> = {};
let lastSave = 0;
const SAVE_EVERY_MS = MEMORY || hasKv() ? 0 : 5 * 60_000;
// One save at a time: two overlapping would send the same waiting counts twice
let saving: Promise<void> = Promise.resolve();

/** Takes what has been saved off what's waiting. */
function settle(sent: typeof pending) {
    for (const [day, counts] of Object.entries(sent)) for (const [k, n] of Object.entries(counts)) {
        pending[day][k] -= n;
        if (pending[day][k] <= 0) delete pending[day][k];
    }
    for (const d of Object.keys(pending)) if (!Object.keys(pending[d]).length) delete pending[d];
}

async function save() {
    if (!Object.keys(pending).length) return;
    if (hasKv() && !MEMORY) {
        const cmds: (string | number)[][] = [];
        for (const [day, counts] of Object.entries(pending)) {
            // (a day has room for so many different counts: past it only the events themselves, not how they split)
            const full = Number(await kv(["HLEN", `tally:${day}`])) > MAX_COUNTS;
            for (const [k, n] of Object.entries(counts)) if (!full || !k.includes(":")) cmds.push(["HINCRBY", `tally:${day}`, k, n]);
            cmds.push(["EXPIRE", `tally:${day}`, (KEEP_DAYS + 5) * 86_400]);
        }
        // (cleared only once Redis has them, so a failed save is tried again)
        const sent = structuredClone(pending);
        await kvPipeline(cmds);
        return settle(sent);
    }
    const t = await read();
    for (const [day, counts] of Object.entries(pending)) {
        const into = (t.days[day] ??= {});
        for (const [k, n] of Object.entries(counts)) into[k] = (into[k] ?? 0) + n;
    }
    const cutoff = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
    for (const d of Object.keys(t.days)) if (d < cutoff) delete t.days[d];
    await write(t);
    for (const d of Object.keys(pending)) delete pending[d];
}

export async function POST(request: Request) {
    if (!MEMORY && !storeReady()) return NextResponse.json({ ok: false }, { status: 503 });
    if (brake(request, "tally", 120, 3600)) return NextResponse.json({ ok: false }, { status: 429 });
    const body = await readJson(request, 64_000);
    if (body === undefined) return NextResponse.json({ ok: false }, { status: 400 });
    const b = (body ?? {}) as { event?: unknown; props?: Record<string, unknown>; events?: unknown };
    const list = (Array.isArray(b.events) ? b.events : [b]).slice(0, 200) as { event?: unknown; props?: Record<string, unknown> }[];
    const day = new Date().toISOString().slice(0, 10);
    const today = (pending[day] ??= {});
    let counted = 0;
    for (const { event, props } of list) {
        // (its own events only: "constructor" is a word every object answers to)
        const spec = typeof event === "string" && Object.hasOwn(EVENTS, event) ? EVENTS[event] : undefined;
        if (!spec) continue;
        counted++;
        today[event as string] = (today[event as string] ?? 0) + 1;
        for (const s of spec.split ?? []) {
            const v = String(props?.[s] ?? "");
            if (VALUE.test(v)) today[`${event}:${s}=${v}`] = (today[`${event}:${s}=${v}`] ?? 0) + 1;
        }
    }
    if (!counted) return NextResponse.json({ ok: false }, { status: 400 });
    // (local development shares the live site's Redis: its clicks aren't the site's)
    if (process.env.NODE_ENV !== "production" && !MEMORY) return NextResponse.json({ ok: true });
    if (Date.now() - lastSave < SAVE_EVERY_MS) return NextResponse.json({ ok: true, held: true });
    lastSave = Date.now();
    try {
        const mine = saving.then(save);
        saving = mine.catch(() => {});
        await mine;
        return NextResponse.json({ ok: true });
    } catch (error) {
        // (kept for the next try)
        console.error("Tally save failed:", error);
        return NextResponse.json({ ok: true, held: true });
    }
}

export async function GET(request: Request) {
    const refused = await refuseUnlessAdmin(request, request.headers.get("x-admin-key"));
    if (refused) return refused;
    if (!MEMORY && !storeReady()) return NextResponse.json({ error: "Nowhere to keep the tally." }, { status: 503 });
    try {
        const days = Number(new URL(request.url).searchParams.get("days"));
        return NextResponse.json(await read(Number.isInteger(days) && days > 0 && days < KEEP_DAYS ? days : KEEP_DAYS), { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
        console.error("Tally read failed:", error);
        return NextResponse.json({ error: "Could not read the tally." }, { status: 502 });
    }
}
