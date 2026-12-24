"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SEEN } from "./arriving";

// Arriving at the desk (desk.tsx), once a visit: from outside the station, among
// the stars, the desk small in its round window; then in through the window to the
// chair. Two and a half seconds; a click, a key or the wheel hurries it along.
//
// Whether it plays is settled before the first paint (./arriving.ts, in page.tsx), so the
// desk doesn't show and then vanish. The movement is worked out ahead as keyframes
// and handed to the browser, which plays it apart from the page's own work: the
// terminal is loading meanwhile.

const MS = 2600;

// How far the eye is from the chair, start to finish, and where the window stands
// on the way, in the same measure (the desk is 1 beyond the chair)
const FROM = 3.3;
const WINDOW = 1.15;
const ROOM = 3.8; // the Cupola round the desk (cupola.tsx) is further off, and shrinks less with distance
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export function Arrival({ started, onDone }: { started: boolean; onDone: () => void }) {
    const [on, setOn] = useState(false);
    const hull = useRef<HTMLDivElement>(null);
    const playing = useRef<Animation[]>([]);
    const done = useRef(onDone);
    done.current = onDone;
    const hurry = () => playing.current.forEach((a) => a.updatePlaybackRate(5));

    useLayoutEffect(() => setOn(document.documentElement.hasAttribute("data-desk-arriving")), []);

    useLayoutEffect(() => {
        if (!on || !hull.current) return;
        const html = document.documentElement;
        const scene = document.querySelector<HTMLElement>("[data-desk-scene]");
        const space = document.querySelector<HTMLElement>("[data-desk-space]");
        const room = document.querySelector<HTMLElement>("[data-desk-room]");
        if (!scene || !space || !room) return void html.removeAttribute("data-desk-arriving");
        const steps = Array.from({ length: 61 }, (_, i) => i / 60);
        const away = steps.map((t) => FROM * (1 - ease(t)));
        // (a slight roll and drift, settling as it comes in)
        const lean = (d: number) => `rotate(${(-2.4 * (d / FROM)).toFixed(3)}deg)`;
        const timing: KeyframeAnimationOptions = { duration: MS, delay: 350, fill: "both", easing: "linear" };
        const a = scene.animate(
            away.map((d, i) => ({ offset: steps[i], opacity: Math.min(1, i / 9), transform: `translateY(${((d / FROM) * 1.5).toFixed(3)}vh) ${lean(d)} scale(${(1 / (1 + d)).toFixed(5)})` })),
            timing,
        );
        const b = hull.current.animate(
            away.map((d, i) => {
                const near = Math.max(0.12, d - WINDOW);
                const k = (0.84 * (FROM - WINDOW)) / near;
                return { offset: steps[i], opacity: d <= WINDOW ? 0 : Math.min(1, near / 0.32), transform: `${lean(d)} scale(${k.toFixed(4)})` };
            }),
            timing,
        );
        const c = space.animate([{ transform: "scale(1)" }, { transform: "scale(1.07)" }, { transform: "scale(1)" }], { ...timing, easing: "ease-in-out" });
        const r = room.animate(
            away.map((d, i) => ({ offset: steps[i], opacity: Math.min(1, i / 9), transform: `${lean(d)} scale(${(1 / (1 + (d / ROOM) ** 2)).toFixed(5)})` })),
            timing,
        );
        const fade = hull.current.parentElement!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: "both", easing: "ease-out" });
        playing.current = [a, b, c, r, fade];
        html.removeAttribute("data-desk-arriving"); // (the animations hold everything in place from here)
        let gone = false;
        a.finished
            .then(() => {
                if (gone) return;
                try {
                    sessionStorage.setItem(SEEN, "1");
                } catch {
                    /* ignore */
                }
                [a, c, r].forEach((x) => x.cancel()); // back to no transform at all: the desk's own measuring needs none
                setOn(false);
                done.current();
            })
            .catch(() => {});
        // Hurried along, by anything but a move of the mouse (and the key goes no further)
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            hurry();
        };
        window.addEventListener("keydown", onKey, true);
        window.addEventListener("wheel", hurry, { passive: true });
        return () => {
            gone = true;
            window.removeEventListener("keydown", onKey, true);
            window.removeEventListener("wheel", hurry);
            playing.current.forEach((x) => x.cancel());
        };
    }, [on]);
    // (the terminal can be started from inside its own frame, by a key)
    useEffect(() => {
        if (started) hurry();
    }, [started]);

    if (!on) return null;
    return (
        <div aria-hidden onPointerDown={hurry} className="fixed inset-0 z-[60] overflow-hidden">
            {/* the station's side, with the window in it */}
            <div ref={hull} className="absolute inset-0 will-change-transform">
                <div
                    className="absolute left-[-30vw] top-1/2 h-[86vmin] w-[160vw] -translate-y-1/2"
                    style={{
                        background:
                            "repeating-linear-gradient(90deg, transparent 0 calc(20vw - 2px), rgba(0,0,0,0.55) calc(20vw - 2px) 20vw), linear-gradient(180deg, #0c0f16 0%, #2a303c 9%, #3b4352 24%, #2b313d 48%, #171b24 76%, #07090e 100%)",
                        boxShadow: "inset 0 2px 0 rgba(255,255,255,0.14), inset 0 -3px 12px rgba(0,0,0,0.8)",
                        maskImage: "radial-gradient(circle 29.5vmin at 50% 50%, transparent 98.5%, #000 100%)",
                        WebkitMaskImage: "radial-gradient(circle 29.5vmin at 50% 50%, transparent 98.5%, #000 100%)",
                    }}
                >
                    {/* rails and a stripe along it */}
                    <div className="absolute inset-x-0 top-[13%] h-[0.5vmin] bg-white/15" />
                    <div className="absolute inset-x-0 bottom-[15%] h-[0.5vmin] bg-black/50" />
                    <div className="absolute inset-x-0 bottom-[19%] h-[0.7vmin] bg-teal-300/35" />
                </div>
                {/* the window's frame, its bolts, and a little light on the glass */}
                <div
                    className="absolute left-1/2 top-1/2 h-[70vmin] w-[70vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{
                        background: "conic-gradient(from 210deg, #1b2029, #6b7485 18%, #2a303b 34%, #12151c 55%, #4b5463 78%, #1b2029)",
                        maskImage: "radial-gradient(circle, transparent 28.8vmin, #000 29vmin)",
                        WebkitMaskImage: "radial-gradient(circle, transparent 28.8vmin, #000 29vmin)",
                    }}
                >
                    {Array.from({ length: 12 }, (_, i) => (
                        <span
                            key={i}
                            className="absolute left-1/2 top-1/2 h-[1.5vmin] w-[1.5vmin] rounded-full"
                            style={{ margin: "-0.75vmin", transform: `rotate(${i * 30 + 15}deg) translateY(-32vmin)`, background: "radial-gradient(circle at 35% 30%, #aab3c2, #2a303b 70%)" }}
                        />
                    ))}
                </div>
                <div
                    className="absolute left-1/2 top-1/2 h-[58vmin] w-[58vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{ background: "linear-gradient(125deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.03) 26%, transparent 40%)", boxShadow: "inset 0 0 6vmin rgba(0,0,0,0.75), inset 0 0 0 0.35vmin rgba(94,234,212,0.25)" }}
                />
            </div>
        </div>
    );
}
