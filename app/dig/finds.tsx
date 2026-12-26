"use client";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Stop } from "@/lib/dig";
import { FINDS, seenFrom, type Find } from "@/lib/dig-finds";
import { gsap, isCalm, useMotion } from "@/lib/motion";

// The things buried in the walls. They're moved straight on the page as the shaft goes by;
// a picture is only fetched once its find is coming up.

export type FindsHand = { /** `lamp`: where its light is, in the page's own pixels */ show: (stops: Stop[], u: number, lamp: { x: number; y: number }) => void };

const STEEPER = 1.55;
const DARK = 0.32; // how bright one is with the lamp elsewhere

/** Puts one where it is now, lit by how near the lamp is. */
function place(el: HTMLElement, find: Find, stops: Stop[], u: number, lamp: { x: number; y: number }) {
    const wide = window.innerWidth >= 1024;
    // (on a wide screen steeper, clear of the gauges)
    const at = seenFrom(stops, wide ? { km: find.km, way: find.way * STEEPER } : find, u);
    el.style.visibility = at ? "visible" : "hidden";
    if (!at) return;
    const im = el.firstElementChild as HTMLImageElement;
    if (!im.src) im.src = `/dig/finds/${find.id}.webp`;
    const [w, h] = [window.innerWidth, window.innerHeight];
    // (the middle of the shaft, as shaft.ts has it)
    const x = w * (wide ? 0.6 : 0.5) + (at.x * h) / 2;
    const y = h * (wide ? 0.5 : 0.38) + (at.y * h) / 2;
    const near = Math.exp(-(((x - lamp.x) ** 2 + (y - lamp.y) ** 2) / (h * 0.24) ** 2));
    el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${((at.size * h) / 2 / 150).toFixed(4)})`;
    el.style.opacity = at.clear.toFixed(2);
    im.style.filter = `brightness(${(DARK + near * 0.95).toFixed(2)})`;
}

/** What was just found, said; it goes when it's put away, or something else is found. */
function Note({ find, onDone }: { find: Find; onDone: () => void }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, (el) => {
        gsap.from(el, { autoAlpha: 0, y: 26, duration: 0.45, ease: "power3.out" });
        gsap.from(el.querySelector("img"), { scale: 0.3, rotation: -40, duration: 0.8, ease: "back.out(1.8)" });
    }, find.id);
    return (
        <div ref={box} role="status" className="absolute inset-x-3 bottom-3 z-10 rounded-2xl border border-white/20 bg-[#14100c] p-4 lg:inset-x-auto lg:bottom-24 lg:right-8 lg:w-80 lg:p-5">
            <div className="flex items-start gap-4 lg:block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/dig/finds/${find.id}.webp`} alt="" className="h-20 w-20 shrink-0 object-contain lg:mb-3 lg:h-32 lg:w-32" />
                <div>
                    <p className="font-display text-xl font-bold tracking-tight">{find.name}</p>
                    <p className="mt-1.5 text-[15px] leading-snug text-neutral-200">{find.says}</p>
                    <p className="mt-1.5 text-[13px] text-neutral-400">Photo: {find.photo}</p>
                </div>
            </div>
            <button type="button" onClick={onDone} className="mt-3 rounded-lg border border-white/30 px-4 py-2 text-sm font-medium transition-colors hover:border-white">Put it in the bag</button>
        </div>
    );
}

/** The bag: a place for each, filled as they're found. Pressing one says it again. */
function Bag({ found, onLook }: { found: string[]; onLook: (f: Find) => void }) {
    return (
        <div className="absolute right-5 top-[11.4rem] rounded-lg bg-black/70 px-3 py-2 text-sm lg:bottom-6 lg:right-8 lg:top-auto lg:flex lg:items-center lg:gap-3 lg:py-1.5">
            <p className="tabular-nums">Found {found.length} of {FINDS.length}</p>
            <ul className="hidden gap-1 lg:flex">
                {FINDS.map((f) => (
                    <li key={f.id} className="h-10 w-10">
                        {found.includes(f.id)
                            /* eslint-disable-next-line @next/next/no-img-element */
                            ? <button type="button" aria-label={f.name} onClick={() => onLook(f)} className="h-full w-full rounded-md p-1 transition-colors hover:bg-white/15"><img src={`/dig/finds/${f.id}.webp`} alt="" className="h-full w-full object-contain" /></button>
                            : <span className="block h-full w-full scale-75 rounded-md border border-dashed border-white/30" />}
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function Finds({ ref, found, onFind }: { ref: Ref<FindsHand>; found: string[]; onFind: (id: string) => void }) {
    const walls = useRef<HTMLDivElement>(null);
    const [look, setLook] = useState<Find | null>(null);
    useImperativeHandle(ref, () => ({
        show(stops, u, lamp) {
            const all = walls.current?.children;
            if (all) FINDS.forEach((f, i) => place(all[i] as HTMLElement, f, stops, u, lamp));
        },
    }), []);
    const take = (f: Find, el: HTMLElement) => {
        if (!isCalm()) gsap.fromTo(el.firstElementChild, { scale: 1.35 }, { scale: 0, rotation: 50, duration: 0.45, ease: "back.in(1.6)" });
        onFind(f.id);
        setLook(f);
    };
    return (
        <>
            <div ref={walls} className="absolute inset-0 overflow-hidden">
                {FINDS.map((f) => (
                    <button key={f.id} type="button" data-find={f.id} tabIndex={found.includes(f.id) ? -1 : 0} aria-label={`Dig out: ${f.name.toLowerCase()}`} onClick={(e) => take(f, e.currentTarget)} className={`group invisible absolute left-0 top-0 h-[300px] w-[300px] will-change-transform focus-visible:outline focus-visible:outline-[6px] focus-visible:outline-white cursor-[inherit] ${found.includes(f.id) ? "pointer-events-none" : ""}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img alt="" className={`h-full w-full object-contain transition-[scale] duration-200 group-hover:[scale:1.15] ${found.includes(f.id) && isCalm() ? "opacity-0" : ""}`} />
                    </button>
                ))}
            </div>
            <Bag found={found} onLook={setLook} />
            {look && <Note find={look} onDone={() => setLook(null)} />}
        </>
    );
}
