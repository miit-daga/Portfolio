"use client";
import { useRef, useState } from "react";
import { maxOf, minOf } from "@/lib/bugs";
import { gsap, useMotion } from "@/lib/motion";
import { Bench, PANEL, type Fix } from "./bench";

// What three shops ask for a lamp: with one price missing, the highest is lost (mingo #669).

const FIX: Fix = {
    project: "mingo", about: "MongoDB queries for plain JavaScript objects", rgb: "190,242,100", pr: 669, href: "https://github.com/kofrasa/mingo/pull/669",
    title: "The highest price that wasn't there",
    story: "A site compares what three shops ask for the same lamp. Press a shop to take its price away, as if it hadn't sent one today, and watch the highest.",
    diff: [["-", "const items = $push(coll, expr, options).slice().sort(compare);"], ["+", "const items = $push(coll, expr, options)"], ["+", "  .filter(o => !isNil(o))"], ["+", "  .sort(compare);"]],
    tail: "JavaScript sorts a missing value to the end, just where the highest was looked for. The lowest was never affected. The same change puts two standard deviations right.",
};
const SHOPS: [name: string, price: number][] = [["Lakeside", 1499], ["Old Town", 1250], ["Station", 1799]];
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function Tag({ name, price, gone, onPress }: { name: string; price: number; gone: boolean; onPress: () => void }) {
    return (
        <button type="button" aria-pressed={gone} aria-label={`${name}, ${gone ? "no price: put it back" : `${rupees(price)}: take it away`}`} onClick={onPress} className={`min-w-0 rounded-xl border px-3 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-4 ${gone ? "border-dashed border-white/25 text-neutral-400 hover:border-white/50" : "border-transparent bg-[#f6f3ee] text-neutral-900 hover:bg-white"}`}>
            <span className="block text-sm">{name}</span>
            <span className="mt-0.5 block whitespace-nowrap font-display text-base font-bold tabular-nums sm:text-2xl">{gone ? "No price" : rupees(price)}</span>
        </button>
    );
}

function Answer({ label, value, wrong }: { label: string; value: number | null; wrong: boolean }) {
    const n = useRef<HTMLParagraphElement>(null);
    useMotion(n, (el) => void gsap.from(el, { yPercent: -30, opacity: 0, duration: 0.4, ease: "back.out(2)" }), String(value));
    return (
        <div className={`flex-1 rounded-xl px-4 py-3.5 transition-colors ${wrong ? "bg-rose-500/20" : "bg-white/5"}`}>
            <p className="text-sm text-neutral-300">{label}</p>
            <p ref={n} className={`font-display text-3xl font-bold tabular-nums tracking-tight sm:text-5xl ${wrong ? "text-rose-300" : ""}`}>{value === null ? "null" : rupees(value)}</p>
        </div>
    );
}

function verdict(missing: number, highest: number | null, lost: boolean) {
    if (missing === SHOPS.length) return "Nobody has a price, so there's no highest and no lowest. That's right, and it's what MongoDB says too.";
    if (lost) return `${missing === 1 ? "One price is missing" : `${missing} prices are missing`}, and the highest is gone with ${missing === 1 ? "it" : "them"}, though there ${missing === 2 ? "is still one" : "are still two"} to choose from. The lowest is fine.`;
    if (missing) return `What's missing is passed over, and the highest is ${rupees(highest ?? 0)}. Just as in MongoDB.`;
    return "All three have a price. Now take one away.";
}

export function Prices() {
    const [fixed, setFixed] = useState(false);
    const [gone, setGone] = useState<string[]>([]);
    const prices = SHOPS.map(([name, price]) => (gone.includes(name) ? undefined : price));
    const highest = maxOf(prices, fixed);
    const lost = highest === null && gone.length < SHOPS.length;
    const press = (name: string) => setGone(gone.includes(name) ? gone.filter((g) => g !== name) : [...gone, name]);
    return (
        <Bench fix={FIX} fixed={fixed} onFix={setFixed}>
            <div className={`${PANEL} p-5 sm:p-7`}>
                <p className="text-sm text-neutral-300">One lamp, brass, today</p>
                <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">{SHOPS.map(([name, price]) => <Tag key={name} name={name} price={price} gone={gone.includes(name)} onPress={() => press(name)} />)}</div>
                <pre className="mt-5 whitespace-pre-wrap text-[13px] leading-relaxed text-neutral-400">{"highest: { $max: ['$lakeside', '$oldTown', '$station'] }\nlowest:  { $min: ['$lakeside', '$oldTown', '$station'] }"}</pre>
                <div className="mt-4 flex gap-3">
                    <Answer label="The highest" value={highest} wrong={lost} />
                    <Answer label="The lowest" value={minOf(prices)} wrong={false} />
                </div>
                <p role="status" className={`mt-5 min-h-[7rem] border-t border-white/10 pt-4 text-[17px] leading-snug sm:min-h-[5rem] ${lost ? "text-rose-200" : "text-neutral-100"}`}>{verdict(gone.length, highest, lost)}</p>
            </div>
        </Bench>
    );
}
