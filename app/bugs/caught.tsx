"use client";
import { useRef, useState } from "react";
import { logsOf, type Level, type Logged } from "@/lib/bugs";
import { gsap, useMotion } from "@/lib/motion";
import { Bench, PANEL, PRESS, type Fix } from "./bench";

// A test that listens on the console for an error, which goes by it (NestJS #19103).

const FIX: Fix = {
    id: "nestjs-console", project: "NestJS", about: "and its log once more", rgb: "251,113,133", pr: 19103, href: "https://github.com/nestjs/nest/pull/19103",
    title: "The error the test never heard",
    story: "The same shop has a test: when a card is refused, an error must be logged. The test listens on the console, so you've told Nest to log there. Run it. Then ask for errors only, and run it again.",
    diff: [["+", "if (forceConsole && Array.isArray(logger)) {"], ["+", "  Logger.overrideLogger(new ConsoleLogger({ forceConsole: true }));"], ["+", "}"]],
    tail: "Log levels are set on whichever logger is in use, and that was the usual one, which writes straight to the screen. Now one that uses the console is put there first. It's out, in NestJS 12.8.0.",
};
const ONLY_ERRORS: Level[] = ["error"];
const SHOP: [Level, string][] = [["log", "Order 118: one lamp, brass"], ["error", "Order 118: the card was refused"]];

function Lines({ title, lines, none }: { title: string; lines: Logged[]; none: string }) {
    return (
        <div className="min-w-0 rounded-xl bg-white/5 p-4">
            <p className="text-sm font-medium text-neutral-200">{title}</p>
            <ul className="mt-2.5 min-h-[5.6rem] space-y-1.5 font-mono text-[13px] leading-snug">
                {lines.map((l) => <li key={l.text} data-line className={l.level === "error" ? "text-rose-200" : "text-neutral-300"}><span className={`font-semibold ${l.level === "error" ? "text-rose-400" : "text-emerald-300"}`}>{l.level.toUpperCase()}</span> {l.text}</li>)}
                {!lines.length && <li className="font-sans text-[15px] text-neutral-400">{none}</li>}
            </ul>
        </div>
    );
}

/** The test's word on it: it only knows what it heard. */
function Verdict({ heard, printed }: { heard: boolean; printed: boolean }) {
    if (heard) return <p className="text-[17px] leading-snug"><span className="font-semibold text-emerald-300">The test passes.</span> The error went through the console, where the test was listening.</p>;
    return <p className="text-[17px] leading-snug"><span className="font-semibold text-rose-300">The test fails: &quot;expected an error to be logged&quot;.</span> {printed && "But it was. It's right there on the screen, and it never went through the console."}</p>;
}

export function Caught() {
    const [fixed, setFixed] = useState(false);
    const [only, setOnly] = useState(false);
    const [runs, setRuns] = useState(0); // since anything was changed
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, (el) => void (runs && gsap.timeline().from(el.querySelectorAll("[data-line]"), { y: -16, opacity: 0, duration: 0.4, ease: "power3.out", stagger: 0.16 }).from("[data-verdict]", { y: 12, opacity: 0, duration: 0.45, ease: "power3.out" }, ">-0.05")), runs);
    const change = (set: () => void) => {
        set();
        setRuns(0);
    };
    const lines = runs ? logsOf(SHOP, { levels: only ? ONLY_ERRORS : undefined, forceConsole: true }, fixed) : [];
    const heard = lines.filter((l) => l.to === "console");
    const past = lines.filter((l) => l.to === "screen");
    return (
        <Bench fix={FIX} fixed={fixed} onFix={(v) => change(() => setFixed(v))}>
            <div ref={box} className={`${PANEL} p-5 sm:p-7`}>
                <div role="group" aria-label="What the shop logs" className="flex flex-wrap gap-2.5">
                    {[false, true].map((v) => <button key={String(v)} type="button" aria-pressed={only === v} onClick={() => change(() => setOnly(v))} className={`${PRESS} ${only === v ? "border-white bg-white/15" : ""}`}>{v ? "Errors only" : "Log everything"}</button>)}
                </div>
                <pre className="mt-4 overflow-x-auto text-[13px] leading-relaxed text-neutral-400">{"NestFactory.create(Shop, {\n"}{only && <span className="text-white">{"  logger: ['error'],\n"}</span>}{"  forceConsole: true,\n})"}{!only && "\n "}</pre>
                <button type="button" onClick={() => setRuns(runs + 1)} className="mt-4 min-h-11 rounded-lg bg-white px-5 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black">Run the test</button>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <Lines title="What the test heard on the console" lines={heard} none={runs ? "Nothing at all." : "Not run yet."} />
                    <Lines title="What went straight to the screen" lines={past} none={runs ? "Nothing." : "Not run yet."} />
                </div>
                <div data-verdict role="status" className="mt-5 min-h-[7rem] border-t border-white/10 pt-4 sm:min-h-[4.6rem]">
                    {runs > 0 && <Verdict heard={heard.some((l) => l.level === "error")} printed={past.length > 0} />}
                </div>
            </div>
        </Bench>
    );
}
