import { useCallback, useEffect, useRef, useState } from "react";
import { gsap, isCalm } from "@/lib/motion";
import { FEED, readFeed, type Quake } from "@/lib/quakes";

// The last day's earthquakes, fetched afresh now and then, and the day played through.

const AGAIN_MS = 120_000;
const DAY_MS = 86_400_000;
const PLAY_S = 26;

export function useDay() {
    const [quakes, setQuakes] = useState<Quake[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [playing, setPlaying] = useState(false);
    const [said, setSaid] = useState({ upTo: 0, count: 0 });
    /** what's on the globe: moved every frame, and read when it's drawn */
    const day = useRef({ upTo: 0, lit: new Map<string, number>(), next: 0 });
    const film = useRef<gsap.core.Tween | null>(null);

    const light = useCallback((all: Quake[], upTo: number) => {
        const d = day.current;
        d.upTo = upTo;
        for (; d.next < all.length && all[d.next].t <= upTo; d.next++) {
            if (!d.lit.has(all[d.next].id)) d.lit.set(all[d.next].id, performance.now());
        }
        setSaid((s) => (s.count === d.next && Math.abs(s.upTo - upTo) < 60_000 ? s : { upTo, count: d.next }));
    }, []);
    const stop = useCallback(() => {
        film.current?.kill();
        film.current = null;
        setPlaying(false);
    }, []);
    const play = useCallback((all: Quake[]) => {
        stop();
        const now = Date.now();
        const clock = { t: now - DAY_MS };
        day.current = { upTo: clock.t, lit: new Map(), next: 0 };
        // (with reduced motion it's all there at once: a tween of no length would end before it was kept, and stay for good)
        if (isCalm()) return light(all, now);
        setPlaying(true);
        film.current = gsap.to(clock, { t: now, duration: PLAY_S, ease: "none", onUpdate: () => light(all, clock.t), onComplete: () => { light(all, now); stop(); } });
    }, [light, stop]);

    const latest = useRef<Quake[] | null>(null);
    const load = useCallback(async () => {
        const r = await fetch(FEED, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
        // (a body cut short, or not what was expected, is the feed not answering too)
        const all = r?.ok ? await r.json().then(readFeed).catch(() => null) : null;
        setFailed(!all && !latest.current);
        if (!all) return;
        const first = !latest.current;
        latest.current = all;
        setQuakes(all);
        if (first) return play(all);
        if (film.current) return;
        // (new ones light up as they come; the rest are already on it)
        const d = day.current;
        d.next = all.findIndex((q) => !d.lit.has(q.id) && q.t > d.upTo - 3_600_000);
        if (d.next < 0) d.next = all.length;
        light(all, Date.now());
    }, [light, play]);
    useEffect(() => {
        void load();
        const again = window.setInterval(() => document.hidden || void load(), AGAIN_MS);
        return () => {
            window.clearInterval(again);
            film.current?.kill();
        };
    }, [load]);
    return { quakes, failed, playing, said, day, load, play: () => quakes && play(quakes), skip: () => {
        stop();
        if (quakes) light(quakes, Date.now());
    } };
}
