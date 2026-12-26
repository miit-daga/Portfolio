"use client";
import { useRef, type ReactNode } from "react";
import { gsap, useMotion } from "@/lib/motion";
import { MOST, YOUR_HOLD_S, sayRow, type Sale, type You } from "@/lib/tickets";
import { lessonOf, nextOf, say } from "./say";
import type { View } from "./use-sale";

// Your side of it: your number, your seats, the time you have, and how it went.

type On = Extract<View, { at: "on" }>;
type Act = (what: (s: Sale) => void) => void;
const BIG = "font-display text-[clamp(2rem,3.4vw,2.8rem)] font-bold leading-[1.02] tracking-tight tabular-nums";
export const MAIN = "h-12 rounded-lg bg-teal-300 px-5 text-base font-semibold text-neutral-950 transition-colors hover:bg-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";
export const PLAIN = "h-12 rounded-lg border border-white/25 px-4 text-[15px] text-white transition-colors hover:border-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";
const LINE = "mt-2 text-[15px] leading-snug text-neutral-300";

function Waiting({ view, ahead, onLeave }: { view: On; ahead: number; onLeave: () => void }) {
    return (
        <>
            <p className="text-sm text-neutral-400">You&apos;re in the waiting room</p>
            <p className={BIG}>{ahead ? `${say(ahead)} ahead of you` : "You're next"}</p>
            <div aria-hidden className="mt-3 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-teal-300 transition-[width] duration-300" style={{ width: `${(1 - ahead / view.drawn) * 100}%` }} /></div>
            <p className={LINE}>You were given number {say(view.drawn)} of {say(view.many)}, by lot. Pressing again won&apos;t help, so don&apos;t.</p>
            <button type="button" onClick={onLeave} className={`${PLAIN} mt-4`}>Leave the queue</button>
        </>
    );
}

function Outside({ tries, act }: { tries: number; act: Act }) {
    return (
        <div className="rounded-lg border border-red-400/40 bg-red-950/40 p-4">
            <p className="text-sm text-red-200">Error 503</p>
            <p className={BIG}>The site isn&apos;t answering</p>
            <p className={LINE}>{tries ? `You've tried ${tries} ${tries === 1 ? "time" : "times"}. So has everybody else.` : "There's no waiting room, and everyone came at once."}</p>
            <button type="button" onClick={() => act((s) => s.refresh())} className={`${MAIN} mt-4 w-full`}>Try again</button>
        </div>
    );
}

/** You're in: there are seats to choose, or there will be if someone doesn't pay. */
function Choosing({ free, act }: { free: number; act: Act }) {
    if (!free) return <><p className={BIG}>You&apos;re in, but nothing is free</p><p className={LINE}>The yellow ones are being paid for. Somebody usually gives up, so watch for one to turn green.</p></>;
    return (
        <>
            <p className={BIG}>You&apos;re in. Choose your seats</p>
            <p className={LINE}>{free < 40 ? `Only ${free} left. ` : ""}Press up to {MOST} green ones, quickly, or let it pick.</p>
            <Picks act={act} />
        </>
    );
}

function Picks({ act }: { act: Act }) {
    return (
        <div className="mt-3 flex gap-2">
            {[1, 2, 4].map((n) => <button key={n} type="button" onClick={() => act((s) => s.chooseFor(n))} className={`${PLAIN} flex-1 !px-2`}>{n === 1 ? "Pick me 1" : `Pick ${n}`}</button>)}
        </div>
    );
}

function Holding({ seats, left, act }: { seats: number[]; left: number | null; act: Act }) {
    return (
        <>
            <p className="text-sm text-neutral-400">{left === null ? "Nothing is keeping these for you" : "Kept for you, for"}</p>
            {left !== null && <p className={`${BIG} ${left < 10 ? "text-amber-300" : ""}`}>{Math.ceil(left)} seconds</p>}
            {left !== null && <div aria-hidden className="mt-3 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-amber-300" style={{ width: `${(left / YOUR_HOLD_S) * 100}%` }} /></div>}
            <p className="mt-3 text-lg font-semibold">{seats.length === 1 ? "Seat" : "Seats"} {[...seats].sort((a, b) => a - b).map(sayRow).join(", ")}</p>
            <button type="button" onClick={() => act((s) => s.pay())} className={`${MAIN} mt-3 w-full`}>Pay for {seats.length === 1 ? "it" : "them"}</button>
        </>
    );
}

/** The ticket itself, if there's one. */
function Ticket({ seats, shared }: { seats: number[]; shared: boolean }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, (el) => void gsap.from(el, { y: -60, rotation: -14, scale: 0.7, autoAlpha: 0, duration: 0.8, ease: "back.out(1.6)" }));
    return (
        <div ref={box} className={`relative flex overflow-hidden rounded-xl text-neutral-950 ${shared ? "bg-rose-300" : "bg-teal-200"}`}>
            <div className="flex-1 p-4">
                <p className="text-sm">Admit {seats.length === 1 ? "one" : ["", "", "two", "three", "four"][seats.length]}</p>
                <p className="font-display text-2xl font-bold leading-tight tracking-tight">{seats.length === 1 ? "Seat" : "Seats"} {[...seats].sort((a, b) => a - b).map(sayRow).join(", ")}</p>
                <p className="mt-1 text-sm font-medium">{shared ? "Sold to somebody else as well" : "They're yours"}</p>
            </div>
            <div aria-hidden className="w-14 border-l-2 border-dashed border-black/40 bg-[repeating-linear-gradient(0deg,#0a0a0a_0_2px,transparent_2px_5px,#0a0a0a_5px_6px,transparent_6px_10px)] bg-clip-content p-3" />
        </div>
    );
}

function Done({ view, onAgain, children }: { view: On; onAgain: () => void; children: ReactNode }) {
    return (
        <>
            {children}
            <p className={LINE}>{lessonOf(view)}</p>
            <p className={LINE}>{nextOf(view)}</p>
            <button type="button" onClick={onAgain} className={`${MAIN} mt-4 w-full`}>Go again</button>
        </>
    );
}

const WHY: Record<Extract<You, { where: "missed" }>["why"], string> = { "sold out": "Sold out", "too slow": "Too slow" };

export function YourTurn({ view, act, onAgain }: { view: On; act: Act; onAgain: () => void }) {
    const { you } = view;
    switch (you.where) {
        case "waiting": return <Waiting view={view} ahead={you.ahead} onLeave={onAgain} />;
        case "outside": return <Outside tries={you.tries} act={act} />;
        case "choosing": return <Choosing free={view.counts.free} act={act} />;
        case "holding": return <Holding seats={you.seats} left={you.left} act={act} />;
        case "paying": return <><p className={BIG}>Paying</p><p className={LINE}>Your bank is thinking about it.</p></>;
        case "got": return <Done view={view} onAgain={onAgain}><Ticket seats={you.seats} shared={you.shared} /></Done>;
        case "missed": return <Done view={view} onAgain={onAgain}><p className={BIG}>{WHY[you.why]}</p></Done>;
    }
}
