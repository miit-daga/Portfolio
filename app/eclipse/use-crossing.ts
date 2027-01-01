import { useEffect, useState } from "react";
import type { Eclipse, Spot } from "@/lib/eclipse-view";
import type { Crossing } from "@/lib/eclipse-shadow";
import type { useEclipses } from "./use-eclipses";

/** The Moon's shadow in `e`, over all the Earth, and what a press on it does; the working out is only fetched when it's asked for. */
export function useCrossing(e: Eclipse | null, { place, lookFrom }: ReturnType<typeof useEclipses>) {
    const [crossing, setCrossing] = useState<Crossing | null>(null);
    const [said, setSaid] = useState("");
    useEffect(() => {
        if (!e) return setCrossing(null);
        let on = true;
        void import("@/lib/eclipse-shadow").then(({ crossingOf }) => on && setCrossing(crossingOf(e, place)));
        return () => {
            on = false;
        };
        // (a new place comes with its own `e`)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [e]);
    const press = async (p: Spot) => {
        if (!e) return;
        const [{ nextOver }, { whereabouts }] = await Promise.all([import("@/lib/eclipse"), import("@/lib/dig")]);
        const name = whereabouts(p).replace(/^(near|in|on) /, "");
        const [next] = nextOver(p, new Date(e.peak - 86_400_000), 1);
        if (!next || Math.abs(next.peak - e.peak) > 86_400_000 / 2) return setSaid(`The shadow doesn't get to ${name}, or it's night there.`);
        setSaid("");
        lookFrom({ ...p, name, zone: place.zone, theirs: false, clock: place.clock ?? place.name });
    };
    return { crossing, press, said };
}
