import { useEffect, useState } from "react";
import { visit } from "@/lib/storage";

// The resume computer's dials, which it remembers for the visit (lib/storage.ts).

/** A setting kept for the visit. */
export function useSession<T extends string>(key: string, init: T, allowed: readonly T[]) {
    const [v, setV] = useState<T>(init);
    useEffect(() => {
        const s = visit.get(key) as T | null;
        if (s && allowed.includes(s)) setV(s);
    }, [key, allowed]);
    const set = (next: T) => {
        setV(next);
        visit.set(key, next);
    };
    return [v, set] as const;
}
