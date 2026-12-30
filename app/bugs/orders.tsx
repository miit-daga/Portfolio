"use client";
import { useRef, useState } from "react";
import { lastPage, pageAt, type Page } from "@/lib/paging";
import { gsap, useMotion } from "@/lib/motion";
import { Bench, PANEL, PRESS, type Fix } from "./bench";

// A shop's orders, seven to a page, paged back through from the last (Django REST framework #10179).

const FIX: Fix = {
    id: "django-rest-framework", project: "Django REST framework", about: "the standard toolkit for web APIs in Django", rgb: "103,232,249", pr: 10179, href: "https://github.com/encode/django-rest-framework/pull/10179",
    title: "The orders nobody was shown",
    story: "A shop has 30 orders, seven to a page. You start at the last page, which has just two, and go back page by page until you've been through them all. Have you?",
    diff: [[" ", "# We are on the final page."], ["-", "offset = self.page_size"], ["+", "offset = len(self.page)"], [" ", "position = None"]],
    tail: "It stepped back over a full page, seven, when the last page had only two: five were passed over. It takes a last page whose orders all came in at the same moment. Planned for 3.19.",
};
const SIZE = 7;
// When each came in, by the minute: some all at once, as when they're brought in from a file
const MINUTES = [1, 1, 1, 1, 1, 1, 2, 3, 4, 4, 4, 4, 5, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 8, 9, 9, 9, 9, 9, 9];
type Walk = { page: Page; seen: number[] };
const start = (fixed: boolean): Walk => {
    const page = lastPage(MINUTES, SIZE, fixed);
    return { page, seen: page.items };
};

function Order({ n, now, seen, missed }: { n: number; now: boolean; seen: boolean; missed: boolean }) {
    const tone = now ? "bg-[rgb(var(--c))] text-neutral-950" : seen ? "bg-white/20 text-white" : missed ? "border border-dashed border-rose-400 bg-rose-500/20 text-rose-200" : "border border-white/15 text-neutral-500";
    return <li data-now={now || undefined} className={`grid h-10 place-items-center rounded-lg text-[15px] font-semibold tabular-nums sm:h-12 ${tone}`}>{n}</li>;
}

function verdict(shown: number, done: boolean) {
    if (!done) return "That's the last page. Keep going back until there's no page before it.";
    if (shown === MINUTES.length) return "You're at the start, and you've been shown all 30.";
    return `You're at the start, so that should be all of them. You were shown ${shown} of ${MINUTES.length}. The other ${MINUTES.length - shown} were never on any page, and nothing said so.`;
}

export function Orders() {
    const [fixed, setFixed] = useState(false);
    const [{ page, seen }, setWalk] = useState<Walk>(() => start(false));
    const list = useRef<HTMLOListElement>(null);
    useMotion(list, (el) => void gsap.from(el.querySelectorAll("[data-now]"), { scale: 0.6, opacity: 0.2, duration: 0.35, ease: "back.out(2)", stagger: 0.035 }), page.items.join());
    const done = !page.previous;
    const lost = done && seen.length < MINUTES.length;
    const back = () => {
        if (!page.previous) return;
        const before = pageAt(MINUTES, SIZE, page.previous, fixed);
        setWalk({ page: before, seen: [...new Set([...seen, ...before.items])] });
    };
    const fix = (v: boolean) => {
        setFixed(v);
        setWalk(start(v));
    };
    const begun = seen.length > page.items.length;
    return (
        <Bench fix={FIX} fixed={fixed} onFix={fix}>
            <div className={`${PANEL} p-5 sm:p-7`}>
                <div className="flex items-baseline justify-between gap-4"><p className="text-sm text-neutral-300">Orders 1 to 30</p><p className="text-[15px] tabular-nums"><span className={`font-semibold ${lost ? "text-rose-300" : "text-white"}`}>{seen.length}</span> <span className="text-neutral-300">of {MINUTES.length} shown to you</span></p></div>
                <ol ref={list} className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-10 sm:gap-2">{MINUTES.map((_, i) => <Order key={i} n={i + 1} now={page.items.includes(i)} seen={seen.includes(i)} missed={lost && !seen.includes(i)} />)}</ol>
                <div className="mt-5 flex flex-wrap gap-2.5">
                    <button type="button" onClick={back} disabled={done} className="min-h-11 rounded-lg bg-[rgb(var(--c))] px-5 text-[15px] font-semibold text-neutral-950 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40">Previous page</button>
                    <button type="button" onClick={() => setWalk(start(fixed))} disabled={!begun} className={PRESS}>Back to the last page</button>
                </div>
                <p role="status" className={`mt-5 min-h-[7rem] border-t border-white/10 pt-4 text-[17px] leading-snug sm:min-h-[5rem] ${lost ? "text-rose-200" : "text-neutral-100"}`}>{begun && !done ? `Orders ${page.items[0] + 1} to ${page.items[page.items.length - 1] + 1}. There are more before these.` : verdict(seen.length, done)}</p>
            </div>
        </Bench>
    );
}
