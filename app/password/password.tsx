"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { onBeat } from "@/lib/calm";
import { gsap, isCalm, useEntrance, useMotion } from "@/lib/motion";
import { SPEEDS, pickWords, readList, sayGuesses, sayLasts, takeApart } from "@/lib/password";
import { Pieces, inkForTime } from "./pieces";
import { makeWall } from "./wall";

// How soon a password would be guessed, and what gives it away. All of it is worked out
// here: what's typed goes nowhere, and isn't kept.

const EXAMPLE = "Kolkata1998!";
const EXAMPLES = ["P@ssw0rd", "virat18kohli", "x7#Kq9!vTz2p"];
const WORDS = 6;
const BENCHMARK = "https://gist.github.com/Chick3nman/32e662a5bb63bc4f51b847bb422222fd";
const PLAIN = "min-h-11 rounded-lg border border-white/25 px-4 text-[15px] font-medium text-white transition-colors hover:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";

type List = ReturnType<typeof readList>;
/** The list guessers start from, fetched once the page is up. */
function useList() {
    const [list, setList] = useState<List | null>(null);
    const [missing, setMissing] = useState(false);
    useEffect(() => {
        void fetch("/password/common.txt").then((r) => (r.ok ? r.text() : "")).then((t) => (t ? setList(readList(t)) : setMissing(true)), () => setMissing(true));
    }, []);
    return { list, missing };
}

function Wall({ list, on }: { list: List | null; on: string }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const wall = useRef<ReturnType<typeof makeWall> | null>(null);
    useEffect(() => {
        if (!canvas.current) return;
        const w = (wall.current = makeWall(canvas.current));
        return onBeat((now) => w.paint(now), w.hurrying);
    }, []);
    useEffect(() => void (list && wall.current?.give([...list.ranks.keys()].slice(0, 6000))), [list]);
    useEffect(() => wall.current?.hurry(), [on]);
    return <canvas ref={canvas} aria-hidden className="fixed inset-0 h-full w-full" />;
}

const CASES: { id: keyof typeof SPEEDS; where: string; how: string }[] = [
    { id: "badly", where: "From a stolen list, kept badly", how: "164 billion guesses a second, on one graphics card" },
    { id: "well", where: "From a stolen list, kept well", how: "5,750 a second: the site made each guess slow on purpose" },
    { id: "login", where: "At the login page", how: "10 a minute, before the site gets suspicious" },
];
/** How long it holds, each way it might be tried. */
function Lasts({ guesses }: { guesses: number }) {
    const box = useRef<HTMLDListElement>(null);
    useMotion(box, (el) => void gsap.from(el.querySelectorAll("dd"), { opacity: 0, x: 18, duration: 0.4, ease: "power2.out", stagger: 0.07 }), Math.round(Math.log10(guesses + 1) * 4));
    return (
        <dl ref={box} className="divide-y divide-white/15 border-y border-white/15">
            {CASES.map(({ id, where, how }) => (
                <div key={id} className="py-4 sm:flex sm:items-baseline sm:justify-between sm:gap-8">
                    <dt className="text-[17px] font-medium">{where}<span className="block text-[13px] font-normal text-neutral-400">{how}</span></dt>
                    <dd style={{ color: inkForTime(guesses / SPEEDS[id]) }} className="mt-1 font-display text-2xl font-bold leading-tight tracking-tight sm:mt-0 sm:text-right sm:text-3xl">{sayLasts(guesses / SPEEDS[id])}</dd>
                </div>
            ))}
        </dl>
    );
}

/** The example types itself in, once, until someone else does. */
function useTyped() {
    const [value, setValue] = useState("");
    const [mine, setMine] = useState(false); // whether it's the visitor's
    const film = useRef<gsap.core.Tween | null>(null);
    useEffect(() => {
        const at = { n: 0 };
        film.current = gsap.to(at, { n: EXAMPLE.length, duration: isCalm() ? 0 : 1.7, delay: isCalm() ? 0 : 0.9, ease: "none", onUpdate: () => setValue(EXAMPLE.slice(0, Math.round(at.n))) });
        return () => void film.current?.kill();
    }, []);
    const type = (v: string) => {
        film.current?.kill();
        setMine(true);
        setValue(v);
    };
    return { value, mine, type };
}

/** A whole number under `under`, by chance and evenly. */
function dice(under: number) {
    const [box, fair] = [new Uint32Array(1), Math.floor(2 ** 32 / under) * under];
    do crypto.getRandomValues(box);
    while (box[0] >= fair);
    return box[0] % under;
}

function Better({ list, onPick }: { list: List | null; onPick: (v: string) => void }) {
    const pick = () => list && onPick(pickWords(list.good, WORDS, dice).join(" "));
    return (
        <section className="grid gap-8 lg:grid-cols-2 lg:gap-14">
            <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">What does help</h2>
                <p className="mt-2 text-[17px] leading-snug text-neutral-200">Length, picked by chance. Six ordinary words that nobody chose are easier to remember than a mess of signs, and harder to guess.</p>
                <button type="button" onClick={pick} disabled={!list} className="mt-4 min-h-11 rounded-lg bg-white px-5 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 disabled:opacity-40">Pick me six words</button>
            </div>
            <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">What matters even more</h2>
                <p className="mt-2 text-[17px] leading-snug text-neutral-200">Never use one twice. When a site loses its list, the same names and passwords are tried everywhere else that day, and then nothing has to be guessed. A password manager remembers them for you.</p>
            </div>
        </section>
    );
}

export function Password() {
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    const { list, missing } = useList();
    const { value, mine, type } = useTyped();
    const [hidden, setHidden] = useState(false);
    const { parts, guesses } = useMemo(() => takeApart(value, list?.ranks ?? new Map()), [value, list]);
    return (
        <div ref={page} className="relative min-h-dvh overflow-x-clip bg-[#0a0a0c] text-white">
            <Wall list={list} on={value} />
            <div className="relative mx-auto max-w-[70rem] px-5 pb-16 pt-6 md:px-8 lg:pt-9">
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" className="text-sm text-neutral-300 transition-colors hover:text-white">← Miit Daga</a>
                <h1 data-enter="title" className="mt-8 max-w-3xl font-display text-[clamp(2.4rem,6vw,4.6rem)] font-bold leading-[0.96] tracking-tight">How long would your password last?</h1>
                <div data-enter className="mt-7 max-w-2xl">
                    <label className="block text-[15px] text-neutral-200" htmlFor="password-to-try">Type one like yours</label>
                    <div className="mt-2 flex gap-2">
                        <input id="password-to-try" type={hidden ? "password" : "text"} value={value} onFocus={(e) => !mine && e.target.select()} onChange={(e) => type(e.target.value)} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} data-1p-ignore data-lpignore="true" maxLength={128} className="h-14 min-w-0 flex-1 rounded-lg border border-white/30 bg-black/70 px-4 font-mono text-lg text-white focus:border-white focus:outline-none" />
                        <button type="button" aria-pressed={hidden} onClick={() => setHidden(!hidden)} className={`${PLAIN} h-14`}>{hidden ? "Show" : "Hide"}</button>
                    </div>
                    <p className="mt-2 text-[13px] text-neutral-400">It stays on this page. Nothing you type is sent anywhere, or kept.</p>
                    {/* (without it a common password looks strong) */}
                    {missing && <p role="status" className="mt-2 text-[15px] text-amber-300">The list of common passwords didn&apos;t load, so these times may be far too long. Reload the page to try again.</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        {EXAMPLES.map((x) => <button key={x} type="button" onClick={() => type(x)} className={`${PLAIN} !min-h-9 !px-3 font-mono !text-[13px]`}>{x}</button>)}
                    </div>
                </div>
                <div data-enter className="mt-10"><Pieces parts={parts} hidden={hidden} /></div>
                <div data-enter className="mt-6 max-w-3xl">
                    <p role="status" className="mb-3 text-[17px] text-neutral-100">{value ? <>Someone who knows what people do would get to it in <span className="font-semibold tabular-nums">{sayGuesses(guesses)}</span> guesses.</> : "Nothing to guess yet."}</p>
                    <Lasts guesses={guesses} />
                </div>
                <div data-enter className="mt-12"><Better list={list} onPick={type} /></div>
                <p className="mt-12 max-w-2xl text-[13px] leading-snug text-neutral-500">A reckoning, not a promise: a guesser who knows you would do better. The speeds are <a href={BENCHMARK} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-white">measured on an RTX 4090</a>: MD5 for the site that keeps it badly, bcrypt at its usual setting for the one that keeps it well. The list is the 10,000 commonest passwords, then common words and names; the six words come from the <a href="https://www.eff.org/dice" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-white">EFF&apos;s</a>, made for this.</p>
            </div>
        </div>
    );
}
