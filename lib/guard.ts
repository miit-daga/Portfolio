// What the API routes keep themselves safe with: how many times one visitor may
// ask, how much they may send, and the check of the admin key. Server-side only.

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { hasKv, kv, kvPipeline } from "@/lib/store";

/** Where a request came from. (Vercel writes this header itself, so it can't be made up there.) */
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip")?.trim() || "unknown";

/** What visitors' addresses are hashed with. This code is public, so without
 *  GUESTBOOK_SALT it leans on a secret the server has anyway, not on a fixed word. */
const SALTS = ["GUESTBOOK_SALT", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_TOKEN", "GITHUB_API_TOKEN"];
export const salt = () => SALTS.map((k) => process.env[k]).find(Boolean) ?? "miit-guestbook-v1";
/** A visitor's address as the guestbook and the boards keep it. */
export const hashIp = (ip: string) => createHash("sha256").update(`${salt()}:${ip}`).digest("hex").slice(0, 16);
const who = (req: Request) => createHash("sha256").update(`${salt()}:guard:${clientIp(req)}`).digest("hex").slice(0, 16);

// ---- how often -----------------------------------------------------------------

const seen = new Map<string, { n: number; until: number }>();
function countHere(key: string, ms: number) {
    const now = Date.now();
    if (seen.size > 5000) for (const [k, v] of seen) if (v.until < now || seen.size > 10_000) seen.delete(k);
    const e = seen.get(key);
    if (!e || e.until < now) {
        seen.set(key, { n: 1, until: now + ms });
        return 1;
    }
    return ++e.n;
}

/** A light brake, in this instance's memory: enough against a loop, and free. */
export const brake = (req: Request, what: string, max: number, seconds: number) => countHere(`${what}:${clientIp(req)}`, seconds * 1000) > max;

/** Whether this visitor has done this more than `max` times in `seconds`, counted
 *  in Redis, so for the whole site at once (in memory where there's none). */
export async function limited(req: Request, what: string, max: number, seconds: number) {
    const key = `rl:${what}:${who(req)}`;
    if (!hasKv()) return countHere(key, seconds * 1000) > max;
    try {
        const [, n] = await kvPipeline<string | number | null>([
            ["SET", key, 0, "EX", seconds, "NX"],
            ["INCR", key],
        ]);
        return Number(n) > max;
    } catch {
        return countHere(key, seconds * 1000) > max;
    }
}

/** Starts a visitor's count of something again (`limited`). */
export async function forgive(req: Request, what: string) {
    const key = `rl:${what}:${who(req)}`;
    seen.delete(key);
    if (hasKv()) await kv(["DEL", key]).catch(() => {});
}

// ---- how much ------------------------------------------------------------------

/** A request's JSON; undefined if it isn't any, or is over `max` bytes (it stops reading there). */
export async function readJson(req: Request, max: number): Promise<unknown> {
    if (Number(req.headers.get("content-length") ?? 0) > max || !req.body) return undefined;
    const reader = req.body.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > max) {
            await reader.cancel();
            return undefined;
        }
        parts.push(value);
    }
    try {
        return JSON.parse(Buffer.concat(parts).toString("utf8"));
    } catch {
        return undefined;
    }
}

// ---- the admin key -------------------------------------------------------------

const digest = (s: string) => createHash("sha256").update(s).digest();
/** Whether two secrets are the same, taking as long whichever way they differ. */
export const sameSecret = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

const TRIES = 10;
/** Null if `key` is the site's admin key (GUESTBOOK_ADMIN_KEY), else the answer to
 *  send. Ten wrong ones in an hour and that visitor waits the hour out. */
export async function refuseUnlessAdmin(req: Request, key: unknown): Promise<NextResponse | null> {
    const expected = process.env.GUESTBOOK_ADMIN_KEY;
    // (counted before it's looked at, so many at once get no more tries than one by one)
    if (await limited(req, "admin", TRIES, 3600)) return NextResponse.json({ error: "Too many tries. Come back in an hour." }, { status: 429 });
    if (expected && typeof key === "string" && sameSecret(key, expected)) {
        await forgive(req, "admin");
        return null;
    }
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: "Rejected." }, { status: 401 });
}
