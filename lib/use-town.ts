import { useEffect, useState } from "react";
import type { Town } from "@/components/ui/town-field";
import { KOLKATA, guessPlace, type Guess } from "@/lib/guess-place";

/** Where a ride starts from: the visitor's town as guessed, or whichever they pick; `known` is null till either. */
export function useTown() {
    const [known, setFrom] = useState<Guess | null>(null);
    const [town, setTown] = useState<Town | null>(null);
    // (a town picked in the meantime stays)
    useEffect(() => void guessPlace().then((p) => setFrom((was) => was ?? p)), []);
    const pick = (t: Town | null) => {
        setTown(t);
        if (t) setFrom({ lat: t.lat, lon: t.lon, name: t.name.split(",")[0], theirs: false });
    };
    return { known, from: known ?? KOLKATA, town, pick };
}
