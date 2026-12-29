"use client";
import { useRef, useState } from "react";
import { ROUNDS, isUseless, sayUseless, type Round } from "@/lib/fallbacks";
import { gsap, useMotion } from "@/lib/motion";
import { Bench, PANEL, PRESS, type Fix } from "./bench";

// Code that looks as if it did something, and may not: the visitor says which, and the
// linter says so too, or doesn't (typescript-eslint #13419).

const FIX: Fix = {
    project: "typescript-eslint", about: "the standard linter for TypeScript", rgb: "165,180,252", pr: 13419, href: "https://github.com/typescript-eslint/typescript-eslint/pull/13419",
    title: "The code that does nothing at all",
    story: "This one isn't a bug I fixed. It's a mistake I taught the linter to catch: a fallback that can never change anything. Can you tell which ones those are? Some only look it.",
    diff: [["+", "case '??':"], ["+", "  return getPossibleValues(type, isPossiblyNullish);"], ["+", "case '||':"], ["+", "  return getPossibleValues(type, isPossiblyFalsy, toFalsyStaticValue);"]],
    tail: "A small piece of nearly 500 lines. It works out everything the left side can be when the right side is used. If that's only ever the same thing, the right side is dead weight. Most of the work was in knowing when to say nothing. It's out, in version 8.78.0.",
};

/** The line of code; what's useless in it is underlined, once the linter has said so. */
function Line({ round, flagged }: { round: Round; flagged: boolean }) {
    const { name, type, operator, right } = round;
    return (
        <pre className="overflow-x-auto text-sm leading-loose sm:text-lg">
            <code>
                <span className="text-neutral-400">{"// "}</span>{name}: <span className="text-teal-200">{type}</span>{"\n"}
                <span className="text-violet-300">show</span>({name} <span className={flagged ? "underline decoration-rose-400 decoration-wavy underline-offset-[6px]" : ""}><span className="text-amber-200">{operator}</span> {right}</span>);
            </code>
        </pre>
    );
}

/** What the linter makes of it: before the change it says nothing, whatever the code. */
function Linter({ round, fixed }: { round: Round; fixed: boolean }) {
    const says = fixed && isUseless(round.type, round.operator, round.right);
    return (
        <p className={`rounded-lg px-3.5 py-2.5 font-mono text-[13px] leading-relaxed ${says ? "bg-rose-500/15 text-rose-100" : "bg-white/5 text-neutral-300"}`}>
            <span className="text-neutral-400">The linter: </span>{says ? sayUseless(round.operator, round.right) : "no problems found"}
        </p>
    );
}

export function Spot() {
    const [fixed, setFixed] = useState(false);
    const [at, setAt] = useState(0);
    const [said, setSaid] = useState<boolean | null>(null); // whether it was called useless
    const [right, setRight] = useState(0);
    const answer = useRef<HTMLDivElement>(null);
    useMotion(answer, (el) => void (said !== null && gsap.from(el, { y: 14, opacity: 0, duration: 0.45, ease: "power3.out" })), `${at}${said}`);
    const over = at >= ROUNDS.length;
    const round = ROUNDS[Math.min(at, ROUNDS.length - 1)];
    const useless = isUseless(round.type, round.operator, round.right);
    const guess = (v: boolean) => {
        setSaid(v);
        if (v === useless) setRight(right + 1);
    };
    const next = () => {
        setAt(at + 1);
        setSaid(null);
    };
    const again = () => {
        setAt(0);
        setSaid(null);
        setRight(0);
    };
    return (
        <Bench fix={FIX} fixed={fixed} onFix={setFixed} mine="change">
            <div className={`${PANEL} p-5 sm:p-7`}>
                <div className="flex items-baseline justify-between text-sm text-neutral-300">
                    <p>{over ? "That's all of them" : `Line ${at + 1} of ${ROUNDS.length}`}</p>
                    <p className="tabular-nums">{right} right</p>
                </div>
                {over ? (
                    <div className="flex min-h-[22rem] flex-col justify-center">
                        <p className="font-display text-4xl font-bold tracking-tight">{right} of {ROUNDS.length}</p>
                        <p className="mt-3 max-w-md text-[17px] leading-snug text-neutral-200">{right === ROUNDS.length ? "All of them. You'd make a good linter." : "They're easy to miss, which is why it's better left to a tool: it never gets tired of looking."}</p>
                        <button type="button" onClick={again} className={`${PRESS} mt-5 self-start`}>Go again</button>
                    </div>
                ) : (
                    <>
                        <div className="mt-3 min-h-[4.6rem]"><Line round={round} flagged={said !== null && fixed && useless} /></div>
                        <p className="mt-4 text-[17px] font-medium">Does <code className="rounded bg-white/10 px-1.5 py-0.5 text-[15px]">{round.operator} {round.right}</code> do anything here?</p>
                        <div className="mt-3 flex flex-wrap gap-2.5">
                            <button type="button" onClick={() => guess(false)} disabled={said !== null} className={PRESS}>Yes, it matters</button>
                            <button type="button" onClick={() => guess(true)} disabled={said !== null} className={PRESS}>No, it&apos;s useless</button>
                        </div>
                        <div ref={answer} role="status" className="mt-5 min-h-[12.5rem] border-t border-white/10 pt-4">
                            {said !== null && (
                                <>
                                    <p className="text-[17px] leading-snug"><span className={`font-semibold ${said === useless ? "text-emerald-300" : "text-amber-200"}`}>{said === useless ? "Right." : "Not quite."}</span> {round.why}</p>
                                    <div className="mt-3"><Linter round={round} fixed={fixed} /></div>
                                    <button type="button" onClick={next} className={`${PRESS} mt-3.5`}>{at === ROUNDS.length - 1 ? "See how you did" : "Next line"}</button>
                                </>
                            )}
                        </div>
                    </>
                )}
            </div>
        </Bench>
    );
}
