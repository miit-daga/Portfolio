import { NextResponse, after } from "next/server";
import { MOST_LINES, canBe, inksOf, isMonth, monthOf, readLine, type Line, type Sheet } from "@/lib/drawing";
import { brake, forgive, limited, readJson, refuseUnlessAdmin } from "@/lib/guard";
import { MAIL_ID } from "@/lib/light-mail";
import { hasKv, kv, kvPipeline } from "@/lib/store";
import { cityOf } from "@/lib/visitor-city";

// The picture everyone draws (app/drawing, lib/drawing.ts): a sheet for each month.
//
//   GET            this month's sheet, or another's (?m=2026-12), and how many lines each has
//   POST           { id, ink, path } adds a line, one a day for each visitor; the same id
//                  and line again, only once
//   DELETE         { id, month, key } takes one out: the admin key, as for the guestbook
//
// In Redis, a hash for each month (drawing:2026-12), a field for each line, and one of how
// many each has (drawing:months). With a line go its day and city; nothing else of who drew it.

export const dynamic = "force-dynamic";

const MONTHS = "drawing:months";
const DAY_S = 86_400;
const sheetOf = (month: string) => `drawing:${month}`;
const say = (error: string, status: number) => NextResponse.json({ error }, { status });

/** A Redis hash's names and values, from its flat list. */
const pairs = (flat: string[] | null) => (flat ?? []).flatMap((name, i, all): [string, string][] => (i % 2 ? [] : [[name, all[i + 1]]]));
const linesIn = (flat: string[] | null) => pairs(flat).flatMap(([, json]) => readLine(json) ?? []).sort((a, b) => a.at - b.at);

export async function GET(req: Request) {
    if (!hasKv()) return say("There's no paper here.", 503);
    if (brake(req, "drawing", 90, 60)) return say("Easy there.", 429);
    const now = Date.now();
    const asked = new URL(req.url).searchParams.get("m") ?? monthOf(now);
    if (!isMonth(asked)) return say("Which month?", 400);
    try {
        const [flat, months] = await kvPipeline<string[] | null>([["HGETALL", sheetOf(asked)], ["HGETALL", MONTHS]]);
        const sheet: Sheet = { now, month: asked, lines: linesIn(flat), months: Object.fromEntries(pairs(months).map(([m, n]) => [m, Number(n)])) };
        // (a framed one hardly ever changes: only if a line is taken out)
        const cache = asked < monthOf(now) ? "public, s-maxage=300" : "no-store";
        return NextResponse.json(sheet, { headers: { "Cache-Control": cache } });
    } catch (error) {
        console.error("Drawing read failed:", error);
        return say("The picture can't be reached just now.", 502);
    }
}

function readNew(body: unknown, now: number): Pick<Line, "id" | "ink" | "path"> | null {
    const { id, ink, path } = (body ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || !MAIL_ID.test(id) || typeof path !== "string" || !canBe(path)) return null;
    return typeof ink === "number" && inksOf(monthOf(now))[ink] ? { id, ink, path } : null;
}

export async function POST(req: Request) {
    if (!hasKv()) return say("There's no paper here.", 503);
    const at = Date.now();
    const drawn = readNew(await readJson(req, 4_000), at);
    if (!drawn) return say("That didn't come through as a line. Draw it again?", 400);
    const month = monthOf(at);
    const line: Line = { ...drawn, from: cityOf(req), at };
    let counted = false;
    try {
        const [kept, many] = await kvPipeline<string | number | null>([["HGET", sheetOf(month), line.id], ["HLEN", sheetOf(month)]]);
        const there = typeof kept === "string" ? readLine(kept) : null;
        if (there) return there.path === line.path ? NextResponse.json({ line: there }) : say("That one's there already. Draw another?", 409);
        if (Number(many) >= MOST_LINES) return say("This month's paper is full. A blank one goes up on the 1st.", 503);
        if (await limited(req, "drawing", 1, DAY_S)) return say("You've drawn today's line already. Come back tomorrow for another.", 429);
        counted = true;
        if (await kv<number>(["HSETNX", sheetOf(month), line.id, JSON.stringify(line)])) {
            // (the month's count is for the list of sheets: nobody waits for it)
            const count = () => kv(["HINCRBY", MONTHS, month, 1]).catch((error) => console.error("Drawing count failed:", error));
            try {
                after(count);
            } catch {
                await count(); // (outside a request, as in a test)
            }
        }
        return NextResponse.json({ line }, { status: 201 });
    } catch (error) {
        console.error("Drawing add failed:", error);
        // (a line that wasn't kept isn't today's)
        if (counted) await forgive(req, "drawing");
        return say("It couldn't be added just now. Try again?", 502);
    }
}

export async function DELETE(req: Request) {
    if (!hasKv()) return say("There's no paper here.", 503);
    const { id, month, key } = ((await readJson(req, 2_000)) ?? {}) as Record<string, unknown>;
    const refused = await refuseUnlessAdmin(req, key);
    if (refused) return refused;
    if (typeof id !== "string" || !MAIL_ID.test(id) || !isMonth(month)) return say("Which one?", 400);
    const removed = await kv<number>(["HDEL", sheetOf(month), id]);
    if (removed) await kv(["HINCRBY", MONTHS, month, -1]);
    return NextResponse.json({ ok: true, removed });
}
