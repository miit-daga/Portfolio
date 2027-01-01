import { useCallback, useEffect, useRef, useState } from "react";
import { shareOf, type Eclipse, type Of, type Spot } from "@/lib/eclipse-view";
import { KOLKATA, guessPlace } from "@/lib/guess-place";
import { gsap, isCalm } from "@/lib/motion";

// Which eclipses there are over a place, and where in one it is.

export type Place = Spot & { name: string; zone: string; /** whether it's about where the visitor is */ theirs: boolean; /** whose clock the times are by, when it isn't its own */ clock?: string };
const HOME: Place = { lat: KOLKATA.lat, lon: KOLKATA.lon, name: KOLKATA.name, zone: "Asia/Kolkata", theirs: false };
/** Towns that go dark soon, for whoever's own doesn't. */
export const DARK: Place[] = [
    { name: "Luxor", lat: 25.69, lon: 32.64, zone: "Africa/Cairo", theirs: false },
    { name: "Sydney", lat: -33.87, lon: 151.21, zone: "Australia/Sydney", theirs: false },
];

const here = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const SAME_MS = 6 * 3_600_000; // no two are as near as this
/** The next few of the Sun's and the Moon's over a place, and the year the Sun next goes dark there (undefined till it's known). */
export function useEclipses() {
    const [place, setPlace] = useState<Place>(HOME);
    const [of, setOf] = useState<Of>("sun");
    const [both, setBoth] = useState<Record<Of, Eclipse[]> | null>(null);
    const [picks, setPicks] = useState<Record<Of, number>>({ sun: 0, moon: 0 });
    const [total, setTotal] = useState<number | null | undefined>(undefined);
    const wantDark = useRef(false);
    const same = useRef<number | null>(null);
    useEffect(() => {
        // (a place chosen in the meantime stays)
        void guessPlace().then((p) => p.theirs && setPlace((was) => (was === HOME ? { lat: p.lat, lon: p.lon, name: p.name, zone: here(), theirs: true } : was)));
    }, []);
    useEffect(() => {
        let on = true;
        if (!same.current) setBoth(null); // (from the globe, what's there stays till the next is worked out)
        setTotal(undefined);
        void import("@/lib/eclipse").then(({ nextOver, nextMoonOver, nextTotal }) => {
            if (!on) return;
            const now = new Date();
            const sun = nextOver(place, now);
            setBoth({ sun, moon: nextMoonOver(place, now) });
            const wanted = (e: Eclipse) => (same.current ? Math.abs(e.peak - same.current) < SAME_MS : wantDark.current && e.kind === "total");
            setPicks({ sun: Math.max(0, sun.findIndex(wanted)), moon: 0 });
            [wantDark.current, same.current] = [false, null];
            void nextTotal(place, now, () => on).then((y) => on && setTotal(y));
        });
        return () => {
            on = false;
        };
    }, [place]);
    const goDark = (p: Place) => {
        wantDark.current = true;
        setOf("sun");
        setPlace(p);
    };
    /** The one that's shown now, from somewhere else. */
    const lookFrom = (p: Place) => {
        same.current = both?.sun[picks.sun]?.peak ?? null;
        setPlace(p);
    };
    const setPick = (i: number) => setPicks({ ...picks, [of]: i });
    return { place, setPlace, goDark, lookFrom, of, setOf, both, all: both?.[of] ?? null, pick: picks[of], setPick, total };
}

const DARK_S = 7; // what totality lasts, played
const SIDE_S = 5.5; // and what comes before it, and after

/** Where in it it is, 0 to 1: played, or dragged. It opens by playing up to its deepest. */
export function useThrough(e: Eclipse | null, /** the same one from somewhere else stays where it was */ keep = false) {
    const was = useRef<number | null>(null);
    const [share, setShare] = useState(0);
    const [playing, setPlaying] = useState(false);
    const at = useRef({ share: 0 });
    const film = useRef<gsap.core.Animation | null>(null);
    const show = () => setShare(at.current.share);
    const stop = useCallback(() => {
        film.current?.kill();
        film.current = null;
        setPlaying(false);
    }, []);
    /** From the start, up to its deepest. */
    const open = useCallback(() => {
        if (!e) return;
        stop();
        at.current.share = 0;
        show();
        const to = { share: shareOf(e, e.peak), onUpdate: show };
        film.current = gsap.to(at.current, { ...to, duration: isCalm() ? 0 : 5, ease: "power2.inOut", delay: isCalm() ? 0 : 1.2 });
    }, [e, stop]);
    useEffect(() => {
        const from = e?.frames[0].t ?? null;
        const same = keep && from !== null && was.current !== null && Math.abs(from - was.current) < SAME_MS;
        was.current = keep ? from : null;
        if (!same) open();
    }, [open, e, keep]);
    useEffect(() => () => void film.current?.kill(), []);
    const drag = (v: number) => {
        stop();
        at.current.share = v;
        show();
    };
    const play = () => {
        if (!e) return;
        if (playing) return stop();
        if (at.current.share > 0.985) at.current.share = 0;
        const [from, to] = e.whole ? [shareOf(e, e.whole.from), shareOf(e, e.whole.to)] : [0.5, 0.5];
        const now = at.current.share; // (read first: the timeline's fromTo puts it back to the start at once)
        const line = gsap.timeline({ onUpdate: show, onComplete: stop });
        // (what it is at every moment stays true: only how fast the time goes changes)
        line.fromTo(at.current, { share: 0 }, { share: from, duration: SIDE_S, ease: e.whole ? "power1.out" : "none" });
        if (e.whole) line.to(at.current, { share: to, duration: DARK_S, ease: "none" });
        line.to(at.current, { share: 1, duration: SIDE_S, ease: e.whole ? "power1.in" : "none" });
        // (picked up where it is: each stretch's easing undone; with no dark, time runs evenly)
        const when = !e.whole ? line.duration() * now
            : now <= from ? (1 - Math.sqrt(1 - now / Math.max(from, 1e-6))) * SIDE_S
            : now <= to ? SIDE_S + ((now - from) / (to - from)) * DARK_S
            : SIDE_S + DARK_S + Math.sqrt((now - to) / (1 - to)) * SIDE_S;
        line.time(now === 0 ? 0 : when);
        film.current = line;
        setPlaying(true);
    };
    return { share, playing, play, drag };
}
