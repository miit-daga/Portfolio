"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Backend, Part, Request } from "@/lib/backend";
import { mendAll, mischief } from "@/lib/chaos";
import { gsap, useMotion } from "@/lib/motion";
import { NAMES } from "./say";

// What can be done to it by hand: a visit of one's own to follow, a crowd for as long as a
// button is held, and chaos, let loose.

const CROWD = 360; // a second
const PRESS = "h-11 select-none rounded-lg border px-4 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";
export const PLAIN = `${PRESS} border-white/25 bg-[#10151b] text-white hover:border-white/60`;

const nameOf = (p: string) => (p === "lb" ? "the load balancer" : p === "cache" || p === "db" ? `the ${NAMES[p].toLowerCase()}` : NAMES[p as Part]);

/** Where one's own visit is, or how it went. */
function tellVisit(r: Readonly<Request>, now: number): { text: string; good: boolean; over: boolean } {
    const been = (r.trail ?? []).filter((p) => p !== "out");
    const last = been[been.length - 1];
    if (!r.end) {
        const wait = now - r.at;
        const stuck = r.phase === "waiting" && wait > 0.4;
        return { text: stuck ? `You're in the queue at ${nameOf(last)}. ${wait.toFixed(1)} s so far.` : `You're on your way to ${nameOf(last)}.`, good: !stuck, over: false };
    }
    const took = `${(r.took ?? 0).toFixed(2)} s`;
    const server = been.filter((p) => /^s/.test(p)).pop();
    if (r.end === "old") return { text: `You got an older copy of the page, in ${took}. ${nameOf(server ?? "s1")} knew better than to ask the database.`, good: true, over: true };
    if (r.end === "failed") return { text: last === "lb" ? "You got an error: there was no server to send you to." : `You got an error, after ${took}. It went wrong at ${nameOf(last)}.`, good: false, over: true };
    const twice = r.tries ? ` The first server you were sent to was ${r.full ? "full" : "dead"}, so you were sent on.` : "";
    return { text: `You got your page in ${took}. ${nameOf(server ?? "s1")} took you, and ${last === "cache" ? "the cache had it" : "the cache didn't have it, so the database was asked"}.${twice}`, good: true, over: true };
}

/** Sends a visit, and tells of it. */
function useVisit(b: Backend) {
    const [mine, setMine] = useState<Readonly<Request> | null>(null);
    const [told, setTold] = useState<ReturnType<typeof tellVisit> | null>(null);
    useEffect(() => {
        if (!mine) return;
        const look = () => {
            const t = tellVisit(mine, b.now());
            setTold((was) => (was?.text === t.text ? was : t));
            if (t.over) gsap.ticker.remove(look);
        };
        gsap.ticker.add(look);
        return () => gsap.ticker.remove(look);
    }, [mine, b]);
    return { told, visit: () => setMine(b.visit()) };
}

/** Pours visitors in while it's held, by hand or by key. */
function Crowd({ visitors, usual }: { visitors: RefObject<number>; usual: number }) {
    const box = useRef<HTMLButtonElement>(null);
    const [on, setOn] = useState(false);
    useEffect(() => {
        visitors.current = on ? CROWD : usual;
        if (!on) return;
        const off = () => setOn(false);
        const heard = ["pointerup", "pointercancel", "keyup", "blur"] as const;
        heard.forEach((n) => window.addEventListener(n, off));
        return () => heard.forEach((n) => window.removeEventListener(n, off));
    }, [on, usual, visitors]);
    useMotion(box, (el) => {
        if (on) gsap.to(el, { x: 1.5, duration: 0.05, repeat: -1, yoyo: true });
    }, on);
    const down = (e: React.KeyboardEvent) => {
        if (e.key !== " " && e.key !== "Enter") return;
        e.preventDefault();
        setOn(true);
    };
    return (
        <button ref={box} type="button" onPointerDown={() => setOn(true)} onKeyDown={down} onContextMenu={(e) => e.preventDefault()} aria-pressed={on} className={`${on ? `${PRESS} border-amber-300 bg-amber-300 text-black` : PLAIN} touch-none`}>
            {on ? "They're coming" : "Hold for a crowd"}
        </button>
    );
}

/** How the site has done since chaos was let loose. */
type Loose = { since: number; came: number; lost: number };
const counts = (b: Backend) => ({ came: b.totals.ok + b.totals.old + b.totals.failed, lost: b.totals.failed });

function useChaos(b: Backend, onTurn: () => void) {
    const [from, setFrom] = useState<Loose | null>(null);
    const [score, setScore] = useState({ seconds: 0, answered: 1 });
    const latest = useRef(onTurn);
    latest.current = onTurn;
    useEffect(() => {
        if (!from) return;
        const turn = () => {
            mischief(b);
            latest.current();
            next = gsap.delayedCall(gsap.utils.random(2.2, 4.6), turn);
        };
        let next = gsap.delayedCall(0.4, turn);
        const count = () => {
            const { came, lost } = counts(b);
            const n = came - from.came;
            setScore({ seconds: Math.floor(b.now() - from.since), answered: n ? 1 - (lost - from.lost) / n : 1 });
            again.restart(true);
        };
        const again = gsap.delayedCall(0.25, count);
        return () => {
            next.kill();
            again.kill();
        };
    }, [b, from]);
    const flip = () => {
        if (from) {
            mendAll(b);
            latest.current();
        }
        else setScore({ seconds: 0, answered: 1 });
        setFrom(from ? null : { since: b.now(), ...counts(b) });
    };
    return { loose: !!from, score, flip };
}

export function HandsOn({ b, visitors, usual, onTurn, onCall }: { b: Backend; visitors: RefObject<number>; usual: number; onTurn: () => void; onCall: () => void }) {
    const { told, visit } = useVisit(b);
    const { loose, score, flip } = useChaos(b, onTurn);
    return (
        <div>
            <div className="flex flex-wrap gap-2.5">
                <button type="button" onClick={onCall} className={`${PRESS} border-amber-200 bg-amber-200 text-black hover:bg-amber-100`}>You&apos;re on call</button>
                <button type="button" onClick={visit} className={`${PRESS} border-white/60 bg-[#10151b] text-white hover:border-white`}>Visit it yourself</button>
                <Crowd visitors={visitors} usual={usual} />
                <button type="button" aria-pressed={loose} onClick={flip} className={loose ? `${PRESS} border-red-400 bg-red-500/20 text-red-100 hover:bg-red-500/30` : PLAIN}>{loose ? "Stop the chaos" : "Let chaos loose"}</button>
            </div>
            <div role="status" className="mt-3 min-h-[4.2rem] max-w-2xl space-y-1 text-[15px] leading-snug tabular-nums text-neutral-200">
                {told && <p className={told.good ? "" : "text-red-200"}>{told.text}</p>}
                {loose && <p>Chaos has been loose for {score.seconds} s, breaking things at random. The site has still answered <span className={score.answered > 0.95 ? "text-teal-200" : "text-red-200"}>{(score.answered * 100).toFixed(1)}%</span> of everyone.</p>}
                {!told && !loose && <p className="text-neutral-400">On call, you have a minute to keep the site up while things break. Or let chaos do it: Netflix lets a program loose on its own servers that switches them off at random, to be sure nobody watching would notice.</p>}
            </div>
        </div>
    );
}
