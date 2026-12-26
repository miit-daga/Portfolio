import { useEffect, useRef, useState } from "react";
import { onBeat } from "@/lib/calm";
import { gsap } from "@/lib/motion";
import { startSale, type Guard, type Sale, type You } from "@/lib/tickets";

// One sale, from the wait for ten o'clock to the last seat. The seats and the crowd are
// drawn as it goes (hall.ts); the words are only changed a few times a second.

const WAIT_S = 5; // for ten o'clock
const READ_MS = 140;
const LONGEST_S = 0.12; // after a tab was hidden, it goes on from where it was

export type Settings = { many: number } & Guard;
export type View = { at: "before" } | { at: "waiting"; seconds: number } | { at: "on"; you: You; counts: ReturnType<Sale["counts"]>; drawn: number; many: number; guard: Guard; over: boolean };

const read = (s: Sale): View => ({ at: "on", you: s.you(), counts: s.counts(), drawn: s.drawn, many: s.many, guard: s.guard, over: s.over() });

export function useSale() {
    const sale = useRef<Sale | null>(null);
    const [view, setView] = useState<View>({ at: "before" });
    const clock = useRef<gsap.core.Tween | null>(null);
    const look = () => sale.current && setView(read(sale.current));
    useEffect(() => {
        let [was, said] = [0, 0];
        const stop = onBeat((now) => {
            const dt = Math.min(LONGEST_S, (now - was) / 1000);
            was = now;
            const s = sale.current;
            if (!s || s.over()) return;
            s.step(dt);
            if (now - said < READ_MS && !s.over()) return;
            said = now;
            setView(read(s));
        });
        return () => {
            stop();
            clock.current?.kill();
        };
    }, []);
    const start = ({ many, queue, hold }: Settings) => {
        sale.current = null;
        clock.current?.kill();
        const left = { s: WAIT_S };
        setView({ at: "waiting", seconds: WAIT_S });
        clock.current = gsap.to(left, { s: 0, duration: WAIT_S, ease: "none", onUpdate: () => setView({ at: "waiting", seconds: Math.ceil(left.s) }), onComplete: () => {
            sale.current = startSale({ many, guard: { queue, hold } });
            look();
        } });
    };
    /** Something you do, seen at once. */
    const act = (what: (s: Sale) => void) => {
        if (sale.current) what(sale.current);
        look();
    };
    const back = () => {
        sale.current = null;
        setView({ at: "before" });
    };
    return { sale, view, start, act, back };
}
