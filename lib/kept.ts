import { unstable_cache } from "next/cache";
import { after } from "next/server";

// What outside services said, for the routes whose answer is the same for every
// visitor: kept by Next (on Vercel, for all its instances), so a function that
// has just started hands on an answer another one got, without asking again. A
// failure is never kept as an answer, and for a little while the service isn't
// asked again.

/** An answer with something missing: handed on, but not kept. */
export class Partly<T> extends Error {
    constructor(readonly value: T) {
        super("part of the answer is missing");
    }
}

/** Asks one thing at a time for each argument, and after a failure says the same
 *  for `ms` without asking. */
export function rested<A extends string, T>(ask: (arg: A) => Promise<T>, ms: number): (arg: A) => Promise<T> {
    const going = new Map<A, Promise<T>>();
    const failed = new Map<A, { until: number; error: unknown }>();
    return (arg) => {
        const down = failed.get(arg);
        if (down && down.until > Date.now()) return Promise.reject(down.error);
        let call = going.get(arg);
        if (!call) {
            call = ask(arg)
                .catch((error) => {
                    failed.set(arg, { until: Date.now() + ms, error });
                    throw error;
                })
                .finally(() => going.delete(arg));
            going.set(arg, call);
        }
        return call;
    };
}

/** `ask`'s answer, never older than `every` seconds while the service answers.
 *  When it fails, the last good one serves until it is `spare` seconds old, and
 *  while it goes on failing it serves at once, the asking done after the reply. */
export function kept<A extends string, T>(name: string, ask: (arg: A) => Promise<T>, { every, spare, rest }: { every: number; spare: number; rest: number }): (arg: A) => Promise<T> {
    type Got = { at: number; v: T };
    const last = new Map<A, Got>();
    const failing = new Set<A>();
    const fresh = rested<A, Got>(async (arg) => {
        try {
            const got = { at: Date.now(), v: await ask(arg) };
            last.set(arg, got);
            failing.delete(arg);
            return got;
        } catch (error) {
            failing.add(arg);
            throw error;
        }
    }, rest * 1000);
    // (each version of the site keeps its own, as its answers may be shaped differently)
    const stored = unstable_cache(fresh, [name, process.env.VERCEL_GIT_COMMIT_SHA ?? ""], { revalidate: every });
    /** The answer, if it is no older than that. */
    const within = (got: Got | undefined, seconds: number) => (got && Date.now() - got.at <= seconds * 1000 ? got : undefined);
    return async (arg) => {
        const mine = last.get(arg);
        const now = within(mine, every);
        if (now) return now.v;
        const meanwhile = failing.has(arg) && within(mine, spare);
        if (meanwhile) {
            after(() => fresh(arg).catch(() => {}));
            return meanwhile.v;
        }
        try {
            let got = await stored(arg);
            if (!mine || got.at > mine.at) last.set(arg, got);
            if (!within(got, every)) got = await fresh(arg);
            return got.v;
        } catch (error) {
            const old = last.get(arg);
            const spared = within(old, spare);
            if (spared) return spared.v;
            throw error;
        }
    };
}
