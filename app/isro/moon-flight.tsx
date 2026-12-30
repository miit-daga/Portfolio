"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Spot } from "./moon-flight-scene";

// Chandrayaan-3, flown by the scroll: the screen holds still and the page's scroll
// takes the craft from Sriharikota to the Moon's south, forward or back, and then
// down to the ground from close by, slowly (GSAP's ScrollTrigger; the pictures are
// ./moon-flight-scene.ts, to scale, and ./landing-scene.ts). Computers with a
// mouse or trackpad only, and not under reduced motion: elsewhere the section isn't
// there, and the replay below it (./journeys.tsx) tells the same story. Its code and
// pictures come as the visitor gets near.

const FITS = "(min-width: 1024px) and (min-height: 560px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
// How much scroll it takes, in screens: the flight itself, the first of the way down
// seen from far off, and the landing, nearly half of it all
const [FLIGHT, FAR, LANDING] = [7.08, 1.4, 6.9];
const FILM = FLIGHT + FAR + LANDING;
const DISSOLVE = 0.4; // (the last of the far view, over the start of the near one)
const near01 = (x: number) => Math.min(1, Math.max(0, x));
/** Where the pictures are, `s` screens in: the flight's own `p`, the landing's `q`, and how much of the flight still shows. */
const placeAt = (s: number) => ({
    p: s < FLIGHT ? (s / FLIGHT) * 0.885 : 0.885 + near01((s - FLIGHT) / FAR) * 0.066,
    q: near01((s - FLIGHT - FAR + DISSOLVE) / (LANDING + DISSOLVE - 0.1)),
    left: 1 - near01((s - FLIGHT - FAR + DISSOLVE) / DISSOLVE),
});

// (`at`: from and to, in screens of scroll)
const STOPS: { at: [number, number]; date: string; title: string; text: string; note?: string }[] = [
    { at: [0, 0.68], date: "14 July 2023, 2:35 pm", title: "Sriharikota", text: "LVM3, ISRO's heaviest rocket, lifts off with Chandrayaan-3." },
    { at: [0.88, 1.92], date: "15 to 18 July", title: "Not straight to the Moon", text: "Its rocket can't throw it that far. So it circles the Earth, and fires its engine at the lowest point each time round." },
    { at: [2.12, 3.24], date: "18 to 25 July", title: "Every burn stretches the orbit", text: "After five of them, the far end reaches a third of the way to the Moon." },
    { at: [3.48, 4.48], date: "1 August, just after midnight", title: "One last push", text: "Then five days of coasting. This is the real distance, to scale." },
    { at: [4.8, 5.36], date: "5 August", title: "Caught by the Moon", text: "It brakes, and the Moon's gravity takes hold." },
    { at: [5.52, 6.4], date: "6 to 16 August", title: "Now the other way", text: "Each burn shrinks the orbit, from 18,000 km out to about 160." },
    { at: [6.68, 7.16], date: "17 August", title: "Vikram lets go", text: "The lander separates, with the Pragyan rover folded inside." },
    { at: [7.3, 8.1], date: "23 August, 5:44 pm", title: "Nineteen minutes, on its own", text: "30 km up and doing 1.68 km a second, Vikram turns its engines forward and brakes. It flies itself from here." },
    { at: [8.6, 10], date: "Eleven and a half minutes later", title: "Tipping upright", text: "With 28 km left, it still does 336 m a second along the ground. As that goes, it swings its engines round to point down." },
    { at: [10.3, 11.35], date: "800 m up", title: "It stops, and hangs there", text: "Two of the four engines go off. Twelve seconds on the other two, and it starts straight down." },
    { at: [11.75, 12.75], date: "150 m up", title: "Looking for clear ground", text: "It hovers again, up to 22 seconds, while a camera checks below for boulders and craters." },
    { at: [13.15, 14.45], date: "The last 10 m", title: "Down at a walking pace", text: "About a metre a second, blowing the dust out flat: there's no air to hold it up." },
    { at: [14.75, FILM], date: "23 August, 6:03 pm", title: "Shiv Shakti point", text: "A soft landing at 69° south, the first ever near the Moon's south pole.", note: "The ground is the real one, photographed seven weeks before. NASA/GSFC/Arizona State University" },
];
// the day of the flight (launch is day 0), at each of these points along it
const DAYS: [number, number][] = [[0.09, 0], [0.15, 1], [0.2, 3], [0.25, 4], [0.3, 6], [0.355, 11], [0.42, 17.4], [0.6, 22.2], [0.68, 23], [0.73, 26], [0.77, 31], [0.81, 33], [0.835, 34], [0.885, 40]];
const dayAt = (p: number) => {
    const i = DAYS.findIndex(([t]) => p < t);
    if (i === 0) return 0;
    if (i < 0) return 40;
    const [[a, x], [b, y]] = [DAYS[i - 1], DAYS[i]];
    return Math.floor(x + ((p - a) / (b - a)) * (y - x));
};

/** The height, in words: finer as it comes down. */
const heightOf = (m: number) => (m <= 0 ? "landed" : `${m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m < 10 ? m.toFixed(1) : Math.round(m)} m`} above the ground`);

const LABELS = ["earth", "moon", "vikram", "carrier"] as const;
const LABEL_TEXT = { earth: "Earth", moon: "Moon", vikram: "Vikram", carrier: "Propulsion module" };
const LABEL_WHEN: Record<(typeof LABELS)[number], [number, number]> = { earth: [0.45, 0.57], moon: [0.45, 0.59], vikram: [0.866, 0.935], carrier: [0.866, 0.91] };

export function MoonFlight() {
    const [shown, setShown] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const readout = useRef<HTMLParagraphElement>(null);
    const labels = useRef<Partial<Record<(typeof LABELS)[number], HTMLSpanElement | null>>>({});

    useLayoutEffect(() => {
        const fits = window.matchMedia(FITS);
        const read = () => setShown(fits.matches);
        read();
        fits.addEventListener("change", read);
        return () => fits.removeEventListener("change", read);
    }, []);

    useEffect(() => {
        const el = box.current;
        if (!shown || !el) return;
        let gone = false;
        let undo: (() => void) | undefined;

        const start = async () => {
            const [{ gsap }, { ScrollTrigger }, { buildMoonFlight }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger"), import("./moon-flight-scene")]);
            if (gone || !stage.current || !canvas.current) return;
            const flight = { s: 0 };
            let near = false;
            let queued = 0;
            const paint = () => {
                queued = 0;
                if (!near || gone) return;
                const { p, q, left } = placeAt(flight.s);
                if (q > 0) {
                    const high = scene.land(p, q, left);
                    for (const tag of Object.values(labels.current)) if (tag) tag.style.opacity = "0";
                    if (readout.current) readout.current.textContent = `Day 40 · ${heightOf(high)}`;
                    return;
                }
                const s = scene.draw(p);
                const spots: Record<(typeof LABELS)[number], Spot> = { earth: s.earth, moon: s.moon, vikram: s.craft, carrier: s.carrier };
                for (const k of LABELS) {
                    const tag = labels.current[k];
                    if (!tag) continue;
                    const [a, b] = LABEL_WHEN[k];
                    tag.style.opacity = p > a && p < b && spots[k].seen ? "1" : "0";
                    tag.style.transform = `translate(${spots[k].x.toFixed(1)}px, ${spots[k].y.toFixed(1)}px)`;
                }
                if (readout.current) {
                    const km = (n: number) => (n < 1000 ? Math.round(n) : n < 10_000 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100).toLocaleString("en-US");
                    readout.current.textContent = `Day ${dayAt(p)} · ${p < 0.6 ? `${km(s.fromEarth)} km above the Earth` : `${km(s.overMoon)} km above the Moon`}`;
                }
            };
            const redraw = () => (queued ||= requestAnimationFrame(paint));
            let scene: ReturnType<typeof buildMoonFlight>;
            try {
                scene = buildMoonFlight(canvas.current, redraw);
            } catch {
                return setShown(false); // (no WebGL here)
            }
            // (the stage's own width: this page has a scrollbar)
            const size = () => {
                if (!stage.current) return;
                scene.resize(stage.current.clientWidth, stage.current.clientHeight);
                redraw();
            };
            size();
            const wide = new ResizeObserver(size);
            wide.observe(stage.current);

            gsap.registerPlugin(ScrollTrigger);
            const all = gsap.context(() => {
                const film = gsap.timeline({
                    defaults: { ease: "none" },
                    onUpdate: redraw,
                    scrollTrigger: {
                        trigger: el,
                        start: "top top",
                        end: "bottom bottom",
                        pin: stage.current,
                        pinSpacing: false, // (the box already has the height, so nothing moves as this loads)
                        anticipatePin: 1,
                        scrub: 0.7,
                    },
                });
                film.to(flight, { s: FILM, duration: FILM }, 0);
                gsap.utils.toArray<HTMLElement>("[data-stop]").forEach((s, i) => {
                    const [a, b] = STOPS[i].at;
                    if (a > 0) film.fromTo(s, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.11, ease: "power2.out" }, a);
                    if (b < FILM) film.to(s, { autoAlpha: 0, y: -26, duration: 0.1, ease: "power2.in" }, b - 0.1);
                });
                // it fades in as it arrives and out as it leaves, so it has no hard edge
                gsap.fromTo("[data-picture]", { opacity: 0 }, { opacity: 1, ease: "none", scrollTrigger: { trigger: el, start: "top 80%", end: "top 15%", scrub: true } });
                ScrollTrigger.create({
                    trigger: el,
                    start: "top bottom",
                    end: "bottom top",
                    onToggle: (s) => {
                        near = s.isActive;
                        if (near) redraw();
                    },
                });
            }, el);
            near = ScrollTrigger.isInViewport(el);
            redraw();
            const warm = window.setInterval(() => {
                if (!scene.ready()) return;
                window.clearInterval(warm);
                if (!near) scene.warm();
            }, 200);

            // Something above growing moves this down: measured again once the page rests
            let height = document.body.scrollHeight;
            let timer = 0;
            const ro = new ResizeObserver(() => {
                if (document.body.scrollHeight === height) return;
                height = document.body.scrollHeight;
                window.clearTimeout(timer);
                timer = window.setTimeout(() => ScrollTrigger.refresh(true), 200);
            });
            ro.observe(document.body);
            undo = () => {
                ro.disconnect();
                wide.disconnect();
                window.clearInterval(warm);
                window.clearTimeout(timer);
                cancelAnimationFrame(queued);
                all.revert();
                scene.dispose();
            };
        };

        const io = new IntersectionObserver(
            ([e]) => {
                if (!e.isIntersecting) return;
                io.disconnect();
                start().catch(() => !gone && setShown(false));
            },
            { rootMargin: "150% 0px" },
        );
        io.observe(el);
        return () => {
            gone = true;
            io.disconnect();
            undo?.();
        };
    }, [shown]);

    if (!shown) return null;
    return (
        <section aria-label="Chandrayaan-3's flight to the Moon" ref={box} className="relative mt-16 w-full" style={{ height: `${(FILM + 1) * 100}vh` }}>
            <div ref={stage} className="relative h-screen w-full overflow-hidden bg-black">
                <div data-picture className="absolute inset-0 opacity-0">
                    <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
                    <div aria-hidden className="absolute bottom-0 left-0 h-[60vh] w-[62vw]" style={{ background: "radial-gradient(ellipse at 0% 100%, rgba(0,0,0,0.88), rgba(0,0,0,0.5) 45%, transparent 72%)" }} />
                    {LABELS.map((k) => (
                        <span key={k} ref={(n) => void (labels.current[k] = n)} aria-hidden className="absolute left-0 top-0 opacity-0 transition-opacity duration-200">
                            <span className="absolute left-2 top-[-1.9rem] whitespace-nowrap text-sm font-medium text-neutral-100 [text-shadow:0_1px_8px_#000]">{LABEL_TEXT[k]}</span>
                        </span>
                    ))}
                    {STOPS.map((s, i) => (
                        <div key={s.title} data-stop className={`absolute bottom-[14vh] left-[6vw] max-w-lg ${i ? "invisible" : ""}`}>
                            <p className="text-base text-amber-200">{s.date}</p>
                            <p className="font-display mt-1 text-4xl font-bold tracking-tight text-white xl:text-5xl">{s.title}</p>
                            <p className="mt-3 text-lg leading-relaxed text-neutral-100">{s.text}</p>
                            {s.note && <p className="mt-3 text-sm leading-relaxed text-neutral-300">{s.note}</p>}
                        </div>
                    ))}
                    <p ref={readout} className="absolute bottom-6 left-[6vw] text-sm tabular-nums text-neutral-300" />
                    <button
                        type="button"
                        onClick={() => {
                            const el = box.current;
                            if (el) window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - 40, behavior: "instant" as ScrollBehavior });
                        }}
                        className="absolute bottom-6 right-6 min-h-10 rounded-full border border-white/25 bg-black/60 px-5 text-sm font-medium text-white transition-colors hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                        Skip the flight
                    </button>
                </div>
            </div>
        </section>
    );
}
