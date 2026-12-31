"use client";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";

// "Send a message", sent by the ground station (ground-station.tsx): the message
// leaves the button as a point of light, the dish picks it up and beams it out,
// and the mail app opens as it goes. Where the dish isn't on the screen (a phone,
// scrolled past it), the light just goes up.
//
// Reduced motion, or a modified click (new tab, etc.), skips straight to the
// normal link.

type Pt = { x: number; y: number };
type Run = { from: Pt; to: Pt; dish: boolean; key: number };

const FLIGHT = 0.6; // seconds from the button to the dish
const BEAM = 0.75; // and how much of the beam is seen before the mail app comes up

/** The dish's small mirror on the screen, if the live dish is on it. */
function dishAt(): Pt | null {
    const el = document.querySelector<HTMLElement>("[data-ground-station][data-ready]");
    const r = el?.getBoundingClientRect();
    if (!r || r.top < -r.height * 0.2 || r.top + r.height * 0.5 > window.innerHeight) return null;
    return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.24 };
}

export function useMailCourier(href: string) {
    const [run, setRun] = useState<Run | null>(null);
    const busy = useRef(false);

    const launch = useCallback(
        (e: React.MouseEvent<HTMLAnchorElement>) => {
            if ([e.metaKey, e.ctrlKey, e.shiftKey, e.altKey, e.button !== 0].some(Boolean)) return;
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            e.preventDefault();
            if (busy.current) return;
            busy.current = true;

            const btn = e.currentTarget.getBoundingClientRect();
            const from = { x: btn.left + btn.width / 2, y: btn.top + btn.height / 2 };
            const dish = dishAt();
            setRun({ from, to: dish ?? { x: from.x + 60, y: -40 }, dish: !!dish, key: Date.now() });

            window.setTimeout(() => {
                setRun(null);
                if (dish) window.dispatchEvent(new CustomEvent("station-send"));
            }, FLIGHT * 1000);
            window.setTimeout(
                () => {
                    busy.current = false;
                    window.location.href = href;
                },
                (FLIGHT + (dish ? BEAM : 0)) * 1000,
            );
        },
        [href],
    );

    const node = run && typeof document !== "undefined" ? createPortal(<Message {...run} />, document.body) : null;
    return { launch, node };
}

// The message on its way: a point of light and what it leaves behind
const Message = ({ from, to, dish }: Run) => {
    const lift = Math.min(from.y, to.y) - (dish ? 70 : 0);
    const mid = { x: (from.x + to.x) / 2, y: lift };
    // (a curve through the middle point, in even steps)
    const path = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        const at = (a: number, b: number, c: number) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * b + t * t * c;
        return { x: at(from.x, mid.x, to.x), y: at(from.y, mid.y, to.y) };
    });
    const x = path.map((p) => p.x);
    const y = path.map((p) => p.y);
    return (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[99990]">
            {[0, 1, 2, 3, 4].map((i) => (
                <motion.span
                    key={i}
                    className="absolute left-0 top-0 block h-5 w-5 rounded-full"
                    style={{ marginLeft: -10, marginTop: -10, background: i ? "radial-gradient(rgba(159,245,230,0.7), transparent 65%)" : "radial-gradient(#fff 18%, rgba(159,245,230,0.9) 34%, transparent 70%)" }}
                    initial={{ x: from.x, y: from.y, opacity: 0, scale: 0.6 }}
                    animate={{ x, y, opacity: [0, 1 - i * 0.18, 1 - i * 0.18, dish ? 0.9 - i * 0.18 : 0], scale: 1.1 - i * 0.16 }}
                    transition={{ duration: FLIGHT - 0.12, delay: i * 0.028, ease: [0.45, 0, 0.6, 1] }}
                />
            ))}
        </div>
    );
};
