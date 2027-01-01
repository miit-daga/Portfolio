"use client";
import { useRef } from "react";
import { DESTINATIONS, NAMES, hasArrived, lasting, type Destination, type Mail } from "@/lib/light-mail";
import { useScrollIn } from "@/lib/scroll-in";

// What has arrived, for everyone to read; and the visitor's own still on their way.

const day = (at: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(at);

export function Arrivals({ all, now, known }: { all: Mail[]; now: number; /** whether the server has said what there is */ known: boolean }) {
    const there = all.filter((m) => m.text && hasArrived(m, now)).sort((a, b) => b.arrives - a.arrives);
    const going = all.filter((m) => !hasArrived(m, now));
    const count = (d: Destination) => going.filter((m) => m.to === d).length;
    const bound = DESTINATIONS.filter((d) => count(d));
    const list = useRef<HTMLUListElement>(null);
    useScrollIn(list, "li", !!there.length);
    return (
        <section aria-labelledby="ls-arrived" className="relative mx-auto max-w-6xl px-5 pb-24 pt-14 md:px-8">
            <h2 id="ls-arrived" className="font-display text-3xl font-bold tracking-tight">
                Arrived
            </h2>
            <p className="mt-2 max-w-2xl text-neutral-400">
                {!known ? "\u00a0" : going.length ? `${going.length} still out there: ${bound.map((d) => `${count(d)} to ${NAMES[d]}`).join(", ")}.` : "Nothing is out there just now. Send the first."}
            </p>
            <ul ref={list} className="mt-8 columns-1 gap-4 sm:columns-2 lg:columns-3">
                {there.map((m) => (
                    <li key={m.id} className="mb-4 break-inside-avoid rounded-xl border border-white/10 bg-neutral-950/80 p-4">
                        <p className="text-base leading-snug text-white [overflow-wrap:anywhere]">{m.text}</p>
                        <p className="mt-3 text-[13px] leading-snug text-neutral-400">
                            {m.name}
                            {m.from ? `, from ${m.from}` : ""}. Reached {NAMES[m.to]} on {day(m.arrives)}, after {lasting(m.arrives - m.at)}.
                        </p>
                    </li>
                ))}
            </ul>
            {known && !there.length && <p className="mt-6 text-neutral-500">Nothing has arrived yet. The Moon is the quickest: 1.3 seconds.</p>}
        </section>
    );
}
