import { NextResponse } from "next/server";
import { brake, limited } from "@/lib/guard";
import { hasKv, kv, kvPipeline } from "@/lib/store";
import { buried, isOut, type Dead, type Star, type StarNow } from "@/lib/visitors-star";

// The visitors' star (lib/visitors-star.ts). GET says how it is; POST is a visit: it
// feeds the star, once a day for each visitor, or lights a new one if it has gone out.
// Kept in Redis: the star, one hash (star:v1), and the ones before it (star:dead). Nothing about who
// came is kept with it, only how many.

export const dynamic = "force-dynamic";

const NOW = "star:v1";
const DEAD = "star:dead";
const BURIED = 60; // the ones before it that are remembered

function readStar(flat: string[] | null): Star | null {
    if (!flat?.length) return null;
    const o = Object.fromEntries(Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], Number(flat[i * 2 + 1])]));
    return [o.n, o.born, o.fed, o.last].every(Number.isFinite) ? (o as unknown as Star) : null;
}
async function look(): Promise<{ star: Star | null; dead: Dead[] }> {
    const [flat, list] = await kvPipeline<string[] | null>([["HGETALL", NOW], ["LRANGE", DEAD, 0, BURIED - 1]]);
    return { star: readStar(flat), dead: (list ?? []).map((d) => JSON.parse(d) as Dead) };
}
const say = (d: StarNow) => NextResponse.json(d, { headers: { "Cache-Control": "no-store" } });

/** As it stands: one that has gone out is already among the dead, though nobody has come since to bury it. */
function standing(star: Star | null, dead: Dead[], now: number) {
    if (!star || !isOut(star, now)) return { star, dead };
    return { star: null, dead: [buried(star), ...dead] };
}

export async function GET(req: Request) {
    if (!hasKv()) return NextResponse.json({ error: "No sky here." }, { status: 503 });
    if (brake(req, "star", 60, 60)) return NextResponse.json({ error: "Easy there." }, { status: 429 });
    const now = Date.now();
    try {
        const { star, dead } = await look();
        return say({ now, ...standing(star, dead, now), did: null });
    } catch (error) {
        console.error("Star read failed:", error);
        return NextResponse.json({ error: "Too cloudy to see it just now." }, { status: 502 });
    }
}

async function light(old: Star | null, now: number): Promise<boolean> {
    // (of several who come at the same moment, one lights it, and the others feed it)
    if ((await kv<string | null>(["SET", "star:lighting", "1", "NX", "PX", 4000])) === null) return false;
    const next: Star = { n: (old?.n ?? 0) + 1, born: now, fed: 1, last: now };
    await kvPipeline([
        ...(old ? [["LPUSH", DEAD, JSON.stringify(buried(old))], ["LTRIM", DEAD, 0, BURIED - 1]] : []),
        ["HSET", NOW, "n", next.n, "born", next.born, "fed", next.fed, "last", next.last],
    ]);
    return true;
}

export async function POST(req: Request) {
    if (!hasKv()) return NextResponse.json({ error: "No sky here." }, { status: 503 });
    const now = Date.now();
    try {
        const before = await look();
        const out = !before.star || isOut(before.star, now);
        const again = await limited(req, "star", 1, 86_400);
        // (one gone out can be lit by anyone, even someone who fed the last)
        if (out && (await light(before.star, now))) return say({ now, ...(await look()), did: "lit" });
        if (again) return say({ now, ...before, did: "already" });
        await kvPipeline([["HINCRBY", NOW, "fed", 1], ["HSET", NOW, "last", now]]);
        return say({ now, ...(await look()), did: "fed" });
    } catch (error) {
        console.error("Star feed failed:", error);
        return NextResponse.json({ error: "Too cloudy to reach it just now." }, { status: 502 });
    }
}
