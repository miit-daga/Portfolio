import { unstable_cache } from "next/cache";

// What outside services said, for the routes whose answer is the same for every
// visitor: kept by Next (on Vercel, for all its instances), so a function that
// has just started hands on the last answer at once and asks again after
// replying. A failure is never kept as an answer, and for a little while the
// service isn't asked again.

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

/** `ask`'s answer, asked for again once it's `every` seconds old, behind the
 *  visitor's back. One older than `atMost` seconds is waited for instead, and
 *  serves only if asking fails, as does the last good one. */
export function kept<A extends string, T>(name: string, ask: (arg: A) => Promise<T>, { every, atMost, rest }: { every: number; atMost: number; rest: number }): (arg: A) => Promise<T> {
    type Got = { at: number; v: T };
    const last = new Map<A, Got>();
    const fresh = rested<A, Got>(async (arg) => {
        const got = { at: Date.now(), v: await ask(arg) };
        last.set(arg, got);
        return got;
    }, rest * 1000);
    // (each version of the site keeps its own, as its answers may be shaped differently)
    const stored = unstable_cache(fresh, [name, process.env.VERCEL_GIT_COMMIT_SHA ?? ""], { revalidate: every });
    return async (arg) => {
        const mine = last.get(arg);
        if (mine && Date.now() - mine.at < every * 1000) return mine.v;
        try {
            let got = await stored(arg);
            if (!mine || got.at > mine.at) last.set(arg, got);
            if (Date.now() - got.at > atMost * 1000) got = await fresh(arg);
            return got.v;
        } catch (error) {
            const old = last.get(arg);
            if (old) return old.v;
            throw error;
        }
    };
}
