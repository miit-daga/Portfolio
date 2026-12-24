import { useEffect, useState } from "react";

// What the resume computer remembers: for good (scores), or for the visit (its
// dials). A browser that won't store anything just starts afresh each time.

export const store = {
    get: (k: string) => {
        try {
            return localStorage.getItem(k);
        } catch {
            return null;
        }
    },
    set: (k: string, v: string) => {
        try {
            localStorage.setItem(k, v);
        } catch {
            /* ignore */
        }
    },
};

/** A setting kept for the visit. */
export function useSession<T extends string>(key: string, init: T, allowed: readonly T[]) {
    const [v, setV] = useState<T>(init);
    useEffect(() => {
        try {
            const s = sessionStorage.getItem(key) as T | null;
            if (s && allowed.includes(s)) setV(s);
        } catch {
            /* ignore */
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const set = (next: T) => {
        setV(next);
        try {
            sessionStorage.setItem(key, next);
        } catch {
            /* ignore */
        }
    };
    return [v, set] as const;
}
