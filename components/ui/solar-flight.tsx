"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { setAsleep } from "@/lib/calm";

// The way into the solar system view (animated-background.tsx): from Kolkata at
// night the camera pulls back past the Moon and the planets, Mars to Neptune, to Pluto, and opens
// onto the view. It plays by itself (a GSAP timeline; the picture is
// solar-flight-scene.ts), the wheel moves along it either way, and Escape or the
// button skips it. Once a visit; after that the view opens straight away, with a
// button to see it again. Computers with a mouse or trackpad only, not under
// reduced motion, and never waited for: if it isn't ready in time, the view just opens.

const SEEN = "solar-flight-seen";
const SECONDS = 19;
const WAIT_MS = 2500;
const FITS = "(min-width: 1024px) and (min-height: 560px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

// (`at`: from where to where along the path each one is named)
const STOPS: { at: [number, number]; name: string; line: string }[] = [
    { at: [0, 0.056], name: "Kolkata", line: "This is where I live." },
    { at: [0.128, 0.194], name: "The Moon", line: "1.3 seconds away, at the speed of light." },
    { at: [0.217, 0.289], name: "Mars", line: "Sunlight takes 12 minutes 40 seconds to get here." },
    { at: [0.317, 0.411], name: "Jupiter", line: "43 minutes." },
    { at: [0.444, 0.544], name: "Saturn", line: "1 hour 20 minutes." },
    { at: [0.613, 0.717], name: "Uranus", line: "2 hours 40 minutes." },
    { at: [0.738, 0.84], name: "Neptune", line: "4 hours 10 minutes. The last of the planets." },
    { at: [0.9, 0.995], name: "Pluto", line: "About 5 hours. Not a planet any more, but it has a heart." },
];
/** When the flight, which starts and ends gently (sine.inOut), is at `q` of the way. */
const when = (q: number) => Math.acos(1 - 2 * q) / Math.PI;

const load = () => Promise.all([import("gsap"), import("./solar-flight-scene")]);
/** Does this screen get the flight? */
export const flightFits = () => window.matchMedia(FITS).matches;
/** Plays it, opening the solar system view first if need be (the command menu). */
export const watchFlight = () => {
    if (document.documentElement.hasAttribute("data-solar-view")) return void window.dispatchEvent(new CustomEvent("solar-flight"));
    try {
        sessionStorage.removeItem(SEEN); // (the view plays it as it opens)
    } catch {
        /* ignore */
    }
    window.dispatchEvent(new CustomEvent("solar-system-view"));
};
/** Fetches its code and the Earth ahead of the press. */
export const fetchFlight = () => {
    if (!flightFits()) return;
    void load().catch(() => {});
    for (const f of ["isro/earth-day-2k.webp", "isro/earth-clouds-2k.webp", "earth-night.jpg", "earth-water.jpg"]) new Image().src = `/arcade/${f}`;
};

/** "Watch the flight", inside the view. */
export function FlightAgain({ className }: { className?: string }) {
    const [fits, setFits] = useState(false);
    useEffect(() => setFits(flightFits()), []);
    if (!fits) return null;
    return (
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("solar-flight"))} className={className}>
            Watch the flight
        </button>
    );
}

export function SolarFlight({ open }: { open: boolean }) {
    const [on, setOn] = useState(false);
    const end = useCallback(() => setOn(false), []);
    // (before the next frame is drawn: the Sun must not have set off yet)
    useLayoutEffect(() => {
        if (!open) return setOn(false);
        const play = () => flightFits() && setOn(true);
        let seen = false;
        try {
            seen = sessionStorage.getItem(SEEN) === "1";
            sessionStorage.setItem(SEEN, "1");
        } catch {
            /* ignore */
        }
        if (!seen) play();
        window.addEventListener("solar-flight", play);
        return () => window.removeEventListener("solar-flight", play);
    }, [open]);
    return on ? <Flight end={end} /> : null;
}

function Flight({ end }: { end: () => void }) {
    const cover = useRef<HTMLDivElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const mark = useRef<HTMLDivElement>(null);
    const skip = useRef<HTMLButtonElement>(null);
    const leave = useRef<() => void>(end);

    useLayoutEffect(() => {
        const html = document.documentElement;
        let gone = false;
        let undo: (() => void) | undefined;
        const from = document.activeElement as HTMLElement | null;
        skip.current?.focus({ preventScroll: true });

        // Cut through black, both ways. The solar system holds still while it goes dark; then
        // it's taken away altogether (globals.css, data-solar-flight), so no dropped frame can
        // let it through the film, and finds its place unseen; and it's back, and still,
        // before the dark clears
        const timers: number[] = [];
        const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(() => !gone && fn(), ms));
        setAsleep(true);
        const black = cover.current!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out", fill: "both" });
        const dark = black.finished.then(
            () => {
                if (gone || !cover.current) return;
                cover.current.style.opacity = "1"; // (its own from here, not the animation's)
                html.setAttribute("data-solar-flight", "");
                setAsleep(false);
                later(1700, () => !clearing && setAsleep(true)); // (nobody sees it: it can rest)
            },
            () => {},
        );
        let clearing = false;
        const clear = async () => {
            if (clearing || gone) return;
            clearing = true;
            await dark;
            if (gone) return;
            setAsleep(false);
            html.removeAttribute("data-solar-flight");
            // (a moment for it to be drawn, in its place, under the dark)
            later(300, () => {
                const out = cover.current!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "ease-in-out", fill: "forwards" });
                out.onfinish = end;
            });
        };
        leave.current = clear;

        const start = async () => {
            // (the wait for its code counts too: the black never holds longer than WAIT_MS)
            const asked = performance.now();
            const code = await Promise.race([load(), new Promise<null>((r) => later(WAIT_MS, () => r(null)))]);
            if (!code) return clear();
            const [{ gsap }, { buildFlight }] = code;
            if (gone || !stage.current || !canvas.current) return;
            const at = { q: 0 };
            let queued = 0;
            const paint = () => {
                queued = 0;
                if (gone) return;
                const k = scene.draw(1 - at.q);
                if (mark.current) mark.current.style.transform = `translate(${k.x.toFixed(1)}px, ${k.y.toFixed(1)}px)`;
            };
            const redraw = () => (queued ||= requestAnimationFrame(paint));
            const scene = buildFlight(canvas.current, redraw);
            const size = () => {
                scene.resize(window.innerWidth, window.innerHeight);
                redraw();
            };
            size();
            window.addEventListener("resize", size);
            undo = () => {
                window.removeEventListener("resize", size);
                cancelAnimationFrame(queued);
                scene.dispose();
            };
            while (!scene.ready()) {
                if (gone) return;
                if (performance.now() - asked > WAIT_MS) {
                    if (scene.begun()) break;
                    return clear();
                }
                await new Promise((r) => setTimeout(r, 60));
            }
            await dark;
            if (gone || clearing) return;
            scene.warm();
            redraw();

            let leaving = false;
            const out = () => {
                if (leaving) return;
                leaving = true;
                film.pause();
                gsap.to(stage.current, { autoAlpha: 0, duration: 0.45, ease: "power1.in", overwrite: true, onComplete: clear });
            };
            leave.current = out;
            const film = gsap.timeline({ paused: true, defaults: { ease: "none" }, onUpdate: redraw, onComplete: out });
            film.to(at, { q: 1, duration: 1, ease: "sine.inOut" }, 0);
            film.to(mark.current, { autoAlpha: 0, duration: 0.05 }, 0.09);
            gsap.utils.toArray<HTMLElement>("[data-stop]", stage.current).forEach((s, i) => {
                const [a, b] = STOPS[i].at.map(when);
                film.fromTo(s, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.035, ease: "power2.out" }, a);
                film.to(s, { autoAlpha: 0, y: -24, duration: 0.03, ease: "power2.in" }, b - 0.03);
            });
            film.timeScale(1 / SECONDS);

            // The wheel pushes it along, forward or back, on top of its own playing, which
            // never stops: so scrolling on always hurries it
            let push = 0; // how much of the flight is still to be added, from 0 to 1
            const onWheel = (e: WheelEvent) => {
                e.preventDefault();
                if (leaving || e.ctrlKey || film.paused()) return;
                if (Math.sign(e.deltaY) !== Math.sign(push)) push = 0;
                push = gsap.utils.clamp(-0.4, 0.4, push + e.deltaY * 0.00042);
            };
            const onTick = (_: number, ms: number) => {
                if (!push || leaving) return;
                const part = Math.abs(push) < 0.0004 ? push : push * (1 - Math.exp(-Math.min(ms, 50) / 160));
                push -= part;
                film.time(gsap.utils.clamp(0, 1, film.time() + part), false);
            };
            gsap.ticker.add(onTick);
            const box = stage.current;
            box.addEventListener("wheel", onWheel, { passive: false });

            gsap.set(mark.current, { autoAlpha: 1 });
            gsap.to(box, {
                autoAlpha: 1,
                duration: 0.8,
                delay: 0.1,
                ease: "power1.out",
                onComplete: () => void (leaving || film.play()),
            });
            const clean = undo;
            undo = () => {
                gsap.ticker.remove(onTick);
                box.removeEventListener("wheel", onWheel);
                gsap.killTweensOf([box, film, at]);
                film.kill();
                clean();
            };
        };
        start().catch(clear); // (no WebGL, or no connection)

        // Escape ends this, not the view under it
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            e.preventDefault();
            e.stopImmediatePropagation();
            leave.current();
        };
        window.addEventListener("keydown", onKey, true);
        return () => {
            gone = true;
            timers.forEach((t) => window.clearTimeout(t));
            window.removeEventListener("keydown", onKey, true);
            undo?.();
            html.removeAttribute("data-solar-flight");
            setAsleep(false);
            from?.isConnected && from.focus({ preventScroll: true });
        };
    }, [end]);

    return (
        // (a dialog, so the view under it leaves the wheel, the keys and the presses to it)
        <div role="dialog" aria-label="A flight from Kolkata to Pluto" onClick={(e) => e.stopPropagation()} className="fixed inset-0 z-[60]">
            <div ref={cover} className="absolute inset-0 bg-black opacity-0">
                <div ref={stage} className="invisible absolute inset-0 overflow-hidden opacity-0">
                    <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
                    <div aria-hidden className="absolute bottom-0 left-0 h-[55vh] w-[60vw]" style={{ background: "radial-gradient(ellipse at 0% 100%, rgba(0,0,0,0.85), rgba(0,0,0,0.45) 45%, transparent 72%)" }} />
                    {/* Kolkata */}
                    <div ref={mark} aria-hidden className="invisible absolute left-0 top-0">
                        <span className="absolute -left-1.5 -top-1.5 h-3 w-3 rounded-full bg-amber-300 shadow-[0_0_18px_6px_rgba(251,191,36,0.55)]" />
                    </div>
                    {STOPS.map((s) => (
                        <div key={s.name} data-stop className="invisible absolute bottom-[13vh] left-[7vw] max-w-lg">
                            <p className="font-display text-5xl font-bold tracking-tight text-white xl:text-6xl">{s.name}</p>
                            <p className="mt-3 text-lg text-neutral-100">{s.line}</p>
                        </div>
                    ))}
                    <p className="absolute bottom-6 left-[7vw] text-sm text-neutral-400">Scroll to move along it</p>
                </div>
                <button
                    ref={skip}
                    type="button"
                    onClick={() => leave.current()}
                    className="absolute bottom-6 right-6 min-h-10 rounded-full border border-white/25 bg-black/60 px-5 text-sm font-medium text-white transition-colors hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                    Skip
                </button>
            </div>
        </div>
    );
}
