"use client";
import { useEffect, useRef } from "react";
import { gsap, riseWords, useMotion } from "@/lib/motion";
import { shade } from "./chart";
import { calledOf, said, type Thing } from "./things";

// A closer look: the view narrows to a telescope's round field, and what's in it swims
// into focus.

const FIELD = 640; // drawn this big, shown smaller
const FILLS: Record<string, number> = { Saturn: 0.94, Pluto: 0.42, Mercury: 0.5, Mars: 0.6, Uranus: 0.56, Neptune: 0.56 };

/** `sunward`: which way the Sun is from it, as the sky was being held. */
function usePicture(thing: Thing, sunward: number) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const g = canvas.current?.getContext("2d");
        if (!g) return;
        const im = new Image();
        im.onload = () => {
            const w = FIELD * (FILLS[thing.id] ?? 0.7);
            const h = (w * im.naturalHeight) / im.naturalWidth;
            g.clearRect(0, 0, FIELD, FIELD);
            g.drawImage(im, (FIELD - w) / 2, (FIELD - h) / 2, w, h);
            if (["Moon", "Mercury", "Venus"].includes(thing.id)) shade(g, { x: FIELD / 2, y: FIELD / 2, r: w / 2 }, thing.lit, sunward);
        };
        im.src = `/sky/${thing.id.toLowerCase()}.webp`;
        return () => {
            im.onload = null;
        };
    }, [thing, sunward]);
    return canvas;
}

export function Eyepiece({ thing, sunward, onClose }: { thing: Thing; sunward: number; onClose: () => void }) {
    const box = useRef<HTMLDivElement>(null);
    const close = useRef<HTMLButtonElement>(null);
    const canvas = usePicture(thing, sunward);
    useEffect(() => {
        const before = document.activeElement;
        close.current?.focus();
        const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", key);
        return () => {
            window.removeEventListener("keydown", key);
            if (before instanceof HTMLElement) before.focus();
        };
    }, [onClose]);
    useMotion(box, () => {
        gsap.from("[data-dark]", { opacity: 0, duration: 0.5 });
        gsap.from("[data-field]", { scale: 0.12, duration: 0.9, ease: "power3.out" });
        gsap.fromTo("[data-seen]", { filter: "blur(22px)", scale: 0.55, opacity: 0.3 }, { filter: "blur(0px)", scale: 1, opacity: 1, duration: 1.7, ease: "power2.inOut", delay: 0.25 });
        // (hands and air are never quite still)
        gsap.to("[data-drift]", { x: 5, y: -4, rotate: 0.5, duration: 2.6, ease: "sine.inOut", yoyo: true, repeat: -1 });
        riseWords("[data-said]", { delay: 1, each: 0.03 });
        gsap.from(close.current, { opacity: 0, duration: 0.5, delay: 1.2 });
    });
    return (
        <div ref={box} role="dialog" aria-modal="true" aria-label={`${calledOf(thing)}, closer`} className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-6 px-5">
            <button type="button" tabIndex={-1} aria-hidden data-dark onClick={onClose} className="absolute inset-0 cursor-default bg-black/90" />
            <div data-field className="pointer-events-none relative aspect-square w-[min(84vw,58dvh)] overflow-hidden rounded-full bg-[#04060b] shadow-[0_0_0_10px_#111417,0_0_0_12px_#2b3136,0_0_70px_10px_#000]">
                <div data-drift className="absolute inset-0">
                    <canvas ref={canvas} data-seen width={FIELD} height={FIELD} role="img" aria-label={calledOf(thing)} className="h-full w-full" />
                </div>
                <div className="absolute inset-0 rounded-full shadow-[inset_0_0_60px_18px_#000]" />
            </div>
            <div className="relative max-w-md text-center">
                <p className="font-display text-3xl font-bold">{calledOf(thing)}</p>
                <p data-said className="mt-2 min-h-[3em] text-base leading-snug text-neutral-200">
                    {said(thing)}
                </p>
                <button ref={close} type="button" onClick={onClose} className="mt-4 h-11 rounded-lg border border-white/25 bg-white/5 px-6 text-[15px] transition-colors hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-200">
                    Back to the sky
                </button>
            </div>
        </div>
    );
}
