"use client";
import { useRef, useState } from "react";
import { makeLogger } from "@/lib/bugs";
import { gsap, useMotion } from "@/lib/motion";
import { Bench, PANEL, PRESS, type Fix } from "./bench";

// A shop whose payments fail, and its log, which should say why (NestJS #19014).

const FIX: Fix = {
    project: "NestJS", about: "the Node.js framework for server-side apps", rgb: "251,113,133", pr: 19014, href: "https://github.com/nestjs/nest/pull/19014",
    title: "The shop that wouldn't say what was wrong",
    story: "You run this shop. Its log was switched off to keep it quiet. Now customers can't pay. Ask it for errors, let someone try to pay, and find out why.",
    diff: [[" ", "if (Array.isArray(logger)) {"], [" ", "  Logger.logLevels = logger;"], ["-", "  return this.staticInstanceRef?.setLogLevels?.(logger);"], ["+", "  this.staticInstanceRef ??= DEFAULT_LOGGER;"], ["+", "  return this.staticInstanceRef.setLogLevels?.(logger);"]],
    tail: "Switching the log off threw the logger away, so there was nothing left to switch back on. It had been like that since 2019. The fix is out, in NestJS 12.8.0.",
};
const WHY = ["The bank didn't answer within 3 seconds", "Card payments: the access key ran out last night", "Can't reach payments.internal:443", "The bank didn't answer within 3 seconds"];

function useShop(fixed: boolean) {
    const [lines, setLines] = useState<string[]>([]);
    const [failed, setFailed] = useState(0);
    const [asked, setAsked] = useState(false);
    const now = useRef(fixed);
    now.current = fixed;
    const start = () => {
        const logger = makeLogger(() => now.current, (t) => setLines((l) => [...l, t].slice(-7)));
        logger.override(false); // logger: false
        return logger;
    };
    const logger = useRef<ReturnType<typeof makeLogger> | null>(null);
    logger.current ??= start();
    const ask = () => {
        logger.current?.override(["error"]);
        setAsked(true);
    };
    const pay = () => {
        logger.current?.error(WHY[failed % WHY.length]);
        setFailed(failed + 1);
    };
    const again = () => {
        logger.current = start();
        setLines([]);
        setFailed(0);
        setAsked(false);
    };
    return { lines, failed, asked, ask, pay, again };
}

function Till({ failed, onPay }: { failed: number; onPay: () => void }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, (el) => void (failed && gsap.fromTo(el.querySelector("[data-sorry]"), { x: -9 }, { x: 0, duration: 0.5, ease: "elastic.out(1,0.25)" })), failed);
    return (
        <div ref={box} className="bg-[#f6f3ee] p-5 text-neutral-900 sm:w-60 sm:shrink-0">
            <p className="text-sm text-neutral-600">Your basket</p>
            <p className="mt-1 font-display text-xl font-bold leading-tight">One lamp, brass</p>
            <p className="mt-0.5 text-lg tabular-nums">₹1,499</p>
            <button type="button" onClick={onPay} className="mt-4 h-11 w-full rounded-lg bg-neutral-900 text-[15px] font-semibold text-white transition-colors hover:bg-neutral-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900">Pay</button>
            <p data-sorry role="status" className="mt-3 min-h-[2.6rem] text-sm leading-snug text-rose-700">{failed > 0 && `Something went wrong. Please try again.${failed > 1 ? ` (${failed} times now)` : ""}`}</p>
        </div>
    );
}

/** What there is to say about a log that's empty. */
function silence(asked: boolean, failed: number) {
    if (!asked) return failed ? `The log is switched off. ${failed} ${failed === 1 ? "error has" : "errors have"} gone unseen.` : "The log is switched off.";
    return failed ? `You asked for errors. ${failed} ${failed === 1 ? "has" : "have"} happened, and there's still nothing here.` : "You've asked for errors. Now let someone pay.";
}

export function Shop() {
    const [fixed, setFixed] = useState(false);
    const { lines, failed, asked, ask, pay, again } = useShop(fixed);
    const fix = (v: boolean) => {
        setFixed(v);
        again();
    };
    return (
        <Bench fix={FIX} fixed={fixed} onFix={fix}>
            <div className={`${PANEL} sm:flex`}>
                <Till failed={failed} onPay={pay} />
                <div className="flex min-h-[20rem] min-w-0 flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-neutral-300">The shop&apos;s log</p>
                        <button type="button" onClick={ask} disabled={asked} className={PRESS}>{asked ? "Asked for errors" : "Ask for errors"}</button>
                    </div>
                    <pre className="mt-3 overflow-x-auto text-[13px] leading-relaxed text-neutral-400">{"NestFactory.create(Shop, { logger: false })"}{asked && "\napp.useLogger(['error'])"}</pre>
                    <ul aria-live="polite" className="mt-3 flex-1 space-y-1.5 border-t border-white/10 pt-3 font-mono text-[13px] leading-snug">
                        {lines.map((l, i) => <li key={`${failed}-${i}`} className="text-rose-200"><span className="text-emerald-300">[Nest]</span> <span className="font-semibold text-rose-400">ERROR</span> <span className="text-amber-200">[Payments]</span> {l}</li>)}
                        {!lines.length && <li className="font-sans text-[15px] text-neutral-300">{silence(asked, failed)}</li>}
                    </ul>
                </div>
            </div>
        </Bench>
    );
}
