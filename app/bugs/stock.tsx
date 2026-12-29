"use client";
import { useRef, useState } from "react";
import { add, afterSaving, freshCounter, setTo, toSend, type Counter, type Sent } from "@/lib/counter";
import { gsap, useMotion } from "@/lib/motion";
import { Bench, PANEL, PRESS, type Fix } from "./bench";

// A shop's stock, counted and then added to, and what the database makes of it
// (Mongoose #16973).

const FIX: Fix = {
    project: "Mongoose", about: "the MongoDB library for Node.js", rgb: "253,186,116", pr: 16973, href: "https://github.com/Automattic/mongoose/pull/16973",
    title: "The count that was quietly lost",
    story: "You keep a shop's stock. The database says there are 10 lamps, but you count the shelf and find 3. Put that right, add the box of 2 that just came in, and save.",
    diff: [["+", "// If `path` was set since the last `save()`, keep sending it as a `$set`"], ["+", "if (previousInc != null || !this.isDirectModified(path)) {"], [" ", "  this.$__.primitiveAtomics[path] = { $inc: valToInc };"], ["+", "}"]],
    tail: "Set a number and then add to it, and only the adding was sent. The database took its own 10, added 2, and nobody was told. It's planned for Mongoose 9.14.",
};
const [STORED, COUNTED, BOX] = [10, 3, 2];
const sayUpdate = (s: Sent) => (!s ? "nothing" : "$set" in s ? `{ $set: { lamps: ${s.$set} } }` : `{ $inc: { lamps: ${s.$inc} } }`);

function useStock(fixed: boolean) {
    const [doc, setDoc] = useState<Counter>(() => freshCounter(STORED));
    const [stored, setStored] = useState(STORED);
    const [steps, setSteps] = useState<string[]>([]);
    const [saved, setSaved] = useState(false);
    const step = (next: Counter, said: string) => {
        setDoc(next);
        setSteps((s) => (saved ? [said] : [...s, said]).slice(-4));
        setSaved(false);
    };
    return {
        doc, stored, steps, saved,
        count: () => step(setTo(doc, COUNTED), `doc.lamps = ${COUNTED}`),
        change: (n: number) => step(add(doc, n, fixed), `doc.$inc('lamps', ${n})`),
        save() {
            const sent = toSend(doc);
            setStored(afterSaving(stored, sent));
            // (it goes on showing what it showed)
            setDoc(freshCounter(doc.shows));
            setSteps((s) => [...s, `await doc.save()\n// sends ${sayUpdate(sent)}`]);
            setSaved(true);
        },
        reset() {
            setDoc(freshCounter(STORED));
            setStored(STORED);
            setSteps([]);
            setSaved(false);
        },
    };
}

function Shown({ label, value, wrong }: { label: string; value: number; wrong: boolean }) {
    const n = useRef<HTMLParagraphElement>(null);
    useMotion(n, (el) => void gsap.from(el, { yPercent: -35, opacity: 0, duration: 0.4, ease: "back.out(2)" }), value);
    return (
        <div className={`flex-1 rounded-xl px-4 py-3.5 transition-colors ${wrong ? "bg-rose-500/20" : "bg-white/5"}`}>
            <p className="text-sm text-neutral-300">{label}</p>
            <p ref={n} className={`font-display text-5xl font-bold tabular-nums tracking-tight sm:text-6xl ${wrong ? "text-rose-300" : ""}`}>{value}</p>
        </div>
    );
}

/** What there is to say about the two of them. */
function verdict(saved: boolean, shows: number, stored: number, steps: number) {
    if (!saved) return steps ? "Not saved yet." : "Both say 10 to begin with.";
    if (shows === stored) return `Saved, and they agree: ${stored}.`;
    return `Saved, with no error. Your screen says ${shows}. Everyone who opens the page from now on will see ${stored}.`;
}

export function Stock() {
    const [fixed, setFixed] = useState(false);
    const { doc, stored, steps, saved, count, change, save, reset } = useStock(fixed);
    const lost = saved && doc.shows !== stored;
    const fix = (v: boolean) => {
        setFixed(v);
        reset();
    };
    return (
        <Bench fix={FIX} fixed={fixed} onFix={fix}>
            <div className={`${PANEL} p-5 sm:p-7`}>
                <div className="flex gap-3">
                    <Shown label="Your screen" value={doc.shows} wrong={false} />
                    <Shown label="The database" value={stored} wrong={lost} />
                </div>
                <div className="mt-4 flex flex-wrap gap-2.5">
                    <button type="button" onClick={count} className={PRESS}>I counted {COUNTED}</button>
                    <button type="button" onClick={() => change(BOX)} className={PRESS}>A box of {BOX} came in</button>
                    <button type="button" onClick={() => change(-1)} disabled={doc.shows < 1} className={PRESS}>One was sold</button>
                    <button type="button" onClick={save} disabled={saved || !steps.length} className="min-h-11 rounded-lg bg-[rgb(var(--c))] px-5 text-[15px] font-semibold text-neutral-950 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40">Save</button>
                </div>
                <pre className="mt-5 min-h-[9.4rem] overflow-x-auto border-t border-white/10 pt-4 text-[13px] leading-relaxed text-neutral-300">{steps.length ? steps.join("\n") : "// what you do shows here, as code"}</pre>
                <p role="status" className={`min-h-[4.2rem] text-[17px] leading-snug ${lost ? "text-rose-200" : "text-neutral-100"}`}>{verdict(saved, doc.shows, stored, steps.length)}</p>
                <button type="button" onClick={reset} disabled={!steps.length} className={`${PRESS} mt-1`}>Start over</button>
            </div>
        </Bench>
    );
}
