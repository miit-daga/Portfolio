"use client";
import { useEffect, useRef, useState } from "react";
import { framedAt, monthOf, sayMonth, type Sheet as Month } from "@/lib/drawing";
import { useScrollIn } from "@/lib/scroll-in";
import { Sheet, type SheetHand } from "./sheet";
import { fetchSheet } from "./use-drawing";

// The months before this one, framed on the wall. Each is fetched as it comes near, and
// pressing one draws it again from its first line.

const FRAME = "bg-[#1b1613] p-[9px] shadow-[inset_0_0_0_1px_#3a2f28,inset_0_0_6px_2px_#000,5px_12px_16px_rgba(0,0,0,0.45),12px_30px_50px_rgba(0,0,0,0.4)]";
const MOUNT = "bg-[#ece7db] p-[9%] shadow-[inset_0_3px_7px_rgba(0,0,0,0.4)]";
const day = (t: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(t);

function Framed({ month, count }: { month: string; count: number }) {
    const box = useRef<HTMLLIElement>(null);
    const hand = useRef<SheetHand>(null);
    const [sheet, setSheet] = useState<Month | null>(null);
    const ask = useRef(() => {});
    useEffect(() => {
        const el = box.current;
        if (!el) return;
        let asking = false;
        const near = new IntersectionObserver(([e]) => e.isIntersecting && ask.current(), { rootMargin: "200px" });
        // (one that didn't come is asked for again: as it comes back into view, or at a press)
        ask.current = () => {
            if (asking) return;
            asking = true;
            void fetchSheet(month)
                .catch(() => null)
                .then((got) => {
                    asking = false;
                    if (!got) return;
                    near.disconnect();
                    setSheet(got);
                });
        };
        near.observe(el);
        return () => near.disconnect();
    }, [month]);
    return (
        <li ref={box}>
            <button type="button" onClick={() => (sheet ? hand.current?.replay() : ask.current())} aria-label={`Watch ${sayMonth(month)} being drawn again`} className={`block w-full ${FRAME}`}>
                <span className={`block ${MOUNT}`}>
                    <span className="relative block aspect-square bg-[#f4efe3] bg-[url(/drawing/paper.webp)] bg-cover shadow-[0_0_0_1px_#cfc7b4]">{sheet && <Sheet ref={hand} lines={sheet.lines} month={month} first={2.5} />}</span>
                </span>
            </button>
            <p className="mt-4 font-display text-lg font-bold">{sayMonth(month)}</p>
            <p className="text-[15px] text-neutral-300">{count} {count === 1 ? "line" : "lines"}</p>
        </li>
    );
}

export function Gallery({ months, now }: { months: Record<string, number>; now: number }) {
    const box = useRef<HTMLElement>(null);
    useScrollIn(box, "li");
    const current = monthOf(now);
    const past = Object.entries(months).filter(([m, n]) => m < current && n > 0).sort(([a], [b]) => b.localeCompare(a));
    return (
        <section ref={box} aria-labelledby="framed" className="mx-auto max-w-[84rem] px-5 pb-28 pt-16 md:px-8">
            <h2 id="framed" className="font-display text-3xl font-bold tracking-tight">The finished ones</h2>
            <ul className="mt-8 grid gap-x-12 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
                {past.map(([m, n]) => <Framed key={m} month={m} count={n} />)}
                {!past.length && (
                    <li>
                        <div aria-hidden className={FRAME}>
                            <div className={MOUNT}><div className="aspect-square bg-[#d9d2c2] shadow-[inset_0_2px_5px_rgba(0,0,0,0.3)]" /></div>
                        </div>
                        <p className="mt-4 text-[15px] leading-snug text-neutral-300">{sayMonth(current)} will hang here from {day(framedAt(current))}.</p>
                    </li>
                )}
            </ul>
        </section>
    );
}
