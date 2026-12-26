"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Through the site's history by scrolling: the screen holds still, and each version
// comes up out of the dark, stops for a moment with what it brought, and goes by
// (GSAP's ScrollTrigger; the versions are pictures standing one behind another in
// CSS 3D, public/time-machine/flight). Computers with a mouse or trackpad only, and
// not under reduced motion: elsewhere it isn't there, and nothing of it is fetched.

export type FlightStop = { id: string; month: string; title: string; what: string };

const FITS = "(min-width: 1024px) and (min-height: 560px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const SCREENS = 5; // how much scroll it takes
const APART = 2600; // px between one version and the next, into the screen
const BEFORE = -0.55; // where the eye waits, short of the first
const EYE = 1300; // px from the eye to the screen (the CSS perspective)

export function TimeFlight({ stops }: { stops: FlightStop[] }) {
    const [shown, setShown] = useState(false);
    const box = useRef<HTMLElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const stars = useRef<HTMLCanvasElement>(null);

    useLayoutEffect(() => {
        const fits = window.matchMedia(FITS);
        const read = () => setShown(fits.matches);
        read();
        fits.addEventListener("change", read);
        return () => fits.removeEventListener("change", read);
    }, []);

    useEffect(() => {
        const el = box.current;
        const st = stage.current;
        const cv = stars.current;
        if (!shown || !el || !st || !cv) return;
        let gone = false;
        let undo: (() => void) | undefined;

        const start = async () => {
            const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
            if (gone) return;
            const frames = [...st.querySelectorAll<HTMLElement>("[data-version]")];
            // Each picture is drawn once, onto a canvas of its own: the browser would read
            // the file again for every size an <img> passes through, and stutter
            frames.forEach(async (f, i) => {
                const pic = f.querySelector("canvas")!;
                const img = new Image();
                img.src = `/time-machine/flight/${stops[i].id}.webp`;
                await img.decode().catch(() => {});
                if (gone || !img.naturalWidth) return;
                pic.width = Math.min(img.naturalWidth, Math.round(f.clientWidth * Math.min(window.devicePixelRatio || 1, 2)));
                pic.height = Math.round((pic.width * img.naturalHeight) / img.naturalWidth);
                const g = pic.getContext("2d")!;
                g.imageSmoothingQuality = "high";
                g.drawImage(img, 0, 0, pic.width, pic.height);
            });
            const words = [...st.querySelectorAll<HTMLElement>("[data-words]")];
            const ticks = [...st.querySelectorAll<HTMLElement>("[data-tick]")];
            const ctx = cv.getContext("2d")!;
            const sky = Array.from({ length: 1100 }, () => ({ x: (Math.random() - 0.5) * 5200, y: (Math.random() - 0.5) * 3200, z: Math.random() * APART * 2, s: 1.2 + Math.random() * 2.2 }));
            let w = 0;
            let h = 0;
            let queued = 0;
            const flight = { at: BEFORE }; // which version the eye is at (0 the first), in between as it moves

            const paint = () => {
                queued = 0;
                frames.forEach((f, i) => {
                    // (kept as they are, ready drawn, even when they can't be seen: making one ready again shows as a stutter)
                    const away = Math.max(-EYE * 0.5, Math.min(APART * 2.3, (i - flight.at) * APART)); // how far ahead
                    const past = Math.max(0, -away);
                    const shownAt = away >= 0 ? Math.max(0, 1 - away / (APART * 2.3)) ** 1.6 : Math.max(0, 1 - past / (EYE * 0.5));
                    f.style.opacity = shownAt.toFixed(3);
                    // (those still to come stand higher, one above another into the distance, and sink into place;
                    // one going by slides off to the right, away from the words)
                    f.style.transform = `translate3d(${(away > 0 ? -away * 0.06 : past * 0.32).toFixed(1)}px, ${(away > 0 ? -away * 0.3 : past * 0.05).toFixed(1)}px, ${(-away).toFixed(1)}px)`;
                });
                // the stars it all moves through
                ctx.clearRect(0, 0, w, h);
                const eye = flight.at * APART;
                for (const s of sky) {
                    const z = (((s.z - eye * 0.8) % (APART * 2)) + APART * 2) % (APART * 2);
                    const k = EYE / (EYE * 0.25 + z);
                    const x = w / 2 + s.x * k;
                    const y = h / 2 + s.y * k;
                    if (x < 0 || x > w || y < 0 || y > h) continue;
                    ctx.globalAlpha = Math.min(1, z / 400) * (1 - z / (APART * 2)) * 0.9;
                    const r = Math.min(3, Math.max(0.9, s.s * k));
                    ctx.fillStyle = "#cfe3ff";
                    ctx.fillRect(x, y, r, r);
                }
                ctx.globalAlpha = 1;
                const near = Math.round(Math.max(0, Math.min(frames.length - 1, flight.at)));
                ticks.forEach((t, i) => t.toggleAttribute("data-on", i <= near && flight.at > -0.3));
            };
            const redraw = () => (queued ||= requestAnimationFrame(paint));
            const size = () => {
                const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
                w = st.clientWidth;
                h = st.clientHeight;
                cv.width = w * dpr;
                cv.height = h * dpr;
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                redraw();
            };
            const wide = new ResizeObserver(size);
            wide.observe(st);

            gsap.registerPlugin(ScrollTrigger);
            const all = gsap.context(() => {
                // (the first comes up out of the dark by itself, and the flight begins with the first bit
                // of scrolling, not when the screen gets to the top: till then it looked as if nothing worked)
                const intro = gsap.fromTo(flight, { at: -1.7 }, { at: BEFORE, duration: 1.7, ease: "power3.out", onUpdate: redraw });
                ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", pin: st, pinSpacing: false, anticipatePin: 1 });
                const film = gsap.timeline({
                    onUpdate: () => {
                        intro.kill();
                        redraw();
                    },
                    scrollTrigger: { trigger: el, start: 0, end: "bottom bottom", scrub: 0.6 },
                });
                film.to(st.querySelector("[data-cue]"), { autoAlpha: 0, duration: 0.2 }, 0);
                // to each version in turn, gathering speed and slowing to a stop at it
                stops.forEach((_, i) => {
                    if (i) film.to(flight, { at: i, duration: 1, ease: "power2.inOut" });
                    else film.fromTo(flight, { at: BEFORE }, { at: 0, duration: 0.55, ease: "power2.out", immediateRender: false }, 0);
                    const there = film.duration();
                    film.fromTo(words[i], { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.22, ease: "power2.out" }, there - 0.24);
                    film.to({}, { duration: i === stops.length - 1 ? 0.5 : 0.28 });
                    if (i < stops.length - 1) film.to(words[i], { autoAlpha: 0, y: -30, duration: 0.18, ease: "power2.in" }, ">-0.04");
                });
            }, el);
            size();
            // (what's above it can still change height as fonts arrive)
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
                window.clearTimeout(timer);
                cancelAnimationFrame(queued);
                all.revert();
            };
        };
        start().catch(() => !gone && setShown(false));
        return () => {
            gone = true;
            undo?.();
        };
    }, [shown, stops]);

    if (!shown) return null;
    return (
        <section ref={box} aria-label="The versions, one after another" className="relative mt-10 w-full" style={{ height: `${SCREENS * 100}vh` }}>
            {/* (over the page's own arrows to the version before and after, which belong to the slider below) */}
            <div ref={stage} className="relative z-30 h-screen w-full overflow-hidden bg-black">
                <canvas ref={stars} aria-hidden className="absolute inset-0 h-full w-full" />
                <div aria-hidden className="absolute inset-0" style={{ perspective: EYE, perspectiveOrigin: "58% 42%" }}>
                    {stops.map((s, i) => (
                        <div key={s.id} data-version className="absolute opacity-0 right-[4vw] top-1/2 aspect-[16/10] w-[min(58vw,118vh)] will-change-transform" style={{ marginTop: "calc(min(58vw, 118vh) * -0.3125)", zIndex: 100 - i }}>
                            <canvas className="h-full w-full rounded-xl border border-white/20 bg-neutral-950" />
                        </div>
                    ))}
                </div>
                {stops.map((s) => (
                    <div key={s.id} data-words className="invisible absolute left-[5vw] top-1/2 w-[29vw] -translate-y-1/2">
                        <p className="text-lg text-teal-200">{s.month}</p>
                        <p className="font-display mt-1 text-4xl font-bold leading-tight tracking-tight text-white xl:text-5xl">{s.title}</p>
                        <p className="mt-4 text-base leading-relaxed text-neutral-200 xl:text-lg">{s.what}</p>
                    </div>
                ))}
                <p data-cue className="absolute left-[5vw] top-[34%] text-lg text-neutral-200">Keep scrolling to fly through them.</p>
                <div aria-hidden className="absolute bottom-9 left-[5vw] flex items-center gap-2">
                    {stops.map((s) => (
                        // (lit by fading a second bar in: changing the colour itself held up the flight)
                        <span key={s.id} data-tick className="group h-1 w-8 rounded-full bg-white/20">
                            <span className="block h-full rounded-full bg-teal-300 opacity-0 transition-opacity duration-300 will-change-[opacity] group-data-[on]:opacity-100" />
                        </span>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={() => {
                        const el = box.current;
                        if (el) window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - 40, behavior: "instant" as ScrollBehavior });
                    }}
                    className="absolute bottom-6 right-6 min-h-10 rounded-full border border-white/25 bg-black/60 px-5 text-sm font-medium text-white transition-colors hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                    Skip to the live versions
                </button>
            </div>
        </section>
    );
}
