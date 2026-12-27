"use client";
import { useRef, useState } from "react";
import { askAbout } from "@/lib/bugs";
import { gsap, useMotion } from "@/lib/motion";
import { Bench, PANEL, PRESS, type Fix } from "./bench";

// An assistant that asks before it spends money, in words nobody can read (haystack #14311).

const FIX: Fix = {
    project: "haystack", about: "deepset's framework for building with AI", rgb: "110,231,183", pr: 14311, href: "https://github.com/deepset-ai/haystack/pull/14311",
    title: "Say yes to something you can't read",
    story: "An AI assistant is about to book flights, and it has to ask you first. Here's exactly what it asks. Would you say yes?",
    diff: [["-", "default_val = json.dumps(v) if not isinstance(v, str) else v"], ["+", "default_val = json.dumps(v, ensure_ascii=False) if not ..."]],
    tail: "One small setting. Asking a person first is there for safety, and it only works if they can read the question. I fixed the same thing where one agent calls another, in #14279.",
};
const CITIES = [["Kolkata", "কলকাতা"], ["Cairo", "القاهرة"], ["Tokyo", "東京"], ["Delhi", "दिल्ली"], ["Seoul", "서울"], ["Athens", "Αθήνα"], ["Bangkok", "กรุงเทพฯ"], ["Tbilisi", "თბილისი"]] as const;
const TRIPS = [[0, 1], [2, 3], [4, 5], [6, 7], [3, 1], [5, 2]];

export function Trip() {
    const [fixed, setFixed] = useState(false);
    const [trip, setTrip] = useState(0);
    const [said, setSaid] = useState<"yes" | "no" | null>(null);
    const answer = useRef<HTMLDivElement>(null);
    useMotion(answer, (el) => void (said && gsap.from(el, { y: 14, opacity: 0, duration: 0.5, ease: "power3.out" })), `${said}${trip}`);
    const cities = TRIPS[trip % TRIPS.length].map((i) => CITIES[i]);
    const next = () => {
        setTrip(trip + 1);
        setSaid(null);
    };
    const names = cities.map(([en]) => en).join(" and ");
    return (
        <Bench fix={FIX} fixed={fixed} onFix={(v) => { setFixed(v); setSaid(null); }}>
            <div className={`${PANEL} p-5 sm:p-7`}>
                <p className="text-sm text-neutral-300">The assistant wants to use <span className="font-mono text-[13px] text-emerald-200">book_flights</span></p>
                <p dir="ltr" className={`mt-4 min-h-[8.5rem] font-mono leading-relaxed [overflow-wrap:anywhere] ${fixed ? "text-xl text-white sm:text-2xl" : "text-base text-rose-100 sm:text-lg"}`}><bdi>{askAbout("cities", cities.map(([, own]) => own), fixed)}</bdi></p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                    <button type="button" onClick={() => setSaid("yes")} disabled={!!said} className="min-h-11 rounded-lg bg-emerald-300 px-5 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-emerald-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40">Yes, book them</button>
                    <button type="button" onClick={() => setSaid("no")} disabled={!!said} className={PRESS}>No</button>
                </div>
                <div ref={answer} role="status" className="mt-5 min-h-[6.5rem] border-t border-white/10 pt-4 text-[17px] leading-snug">
                    {said ? <p>{said === "yes" ? `You've just bought flights to ${names}.` : `You've turned down ${names}.`} {fixed ? "And you knew it." : "Did you know?"}</p> : <p className="text-neutral-400">{fixed ? "The same question, now in the cities' own scripts." : "Every \\u is one letter, in a script that isn't English."}</p>}
                    {said && <button type="button" onClick={next} className={`${PRESS} mt-3`}>Ask me about another trip</button>}
                </div>
            </div>
        </Bench>
    );
}
