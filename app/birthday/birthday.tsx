"use client";
import { useCallback, useRef, useState } from "react";
import { HomeLink } from "@/components/ui/home-link";
import { ask as fetchJson } from "@/lib/ask";
import { momentOf, type BirthStar } from "@/lib/birthday";
import { gsap, isCalm, useEntrance } from "@/lib/motion";
import type { SkyNow } from "@/lib/telescope";
import { useSky } from "./sky/use-sky";
import { Ask, type Asked } from "./ask";
import { Story, starOf, type Birth } from "./story";

// The sky the moment somebody was born: the years are wound back over tonight's, faster
// and faster, and it comes to rest on that one. Worked out here, in the browser.

const BACK_S = 2.6;
const REST_S = 2.8;
const SPIN_H = 60; // hours of sky that go by at each end of it

async function skyAt(at: Date, { lat, lon }: Asked["town"]): Promise<SkyNow> {
    const { skyOver } = await import("@/lib/sky-over");
    return skyOver(at, { lat, lon });
}
function useBirth() {
    const [given, setGiven] = useState<SkyNow | null>(null);
    const [birth, setBirth] = useState<Birth | null>(null);
    const [busy, setBusy] = useState(false);
    const sky = useSky(given, busy || birth !== null);
    const [says, setSays] = useState("");
    const year = useRef<HTMLParagraphElement>(null);

    const wind = async (asked: Asked, from: SkyNow, to: SkyNow) => {
        if (isCalm()) return setGiven(to);
        const count = { y: new Date(from.at).getFullYear() };
        const show = () => {
            if (year.current) year.current.textContent = String(Math.round(count.y));
        };
        setGiven(from);
        const film = gsap.timeline();
        film.set(year.current, { autoAlpha: 1 })
            .to(count, { y: Number(asked.date.slice(0, 4)), duration: BACK_S + REST_S * 0.35, ease: "power2.inOut", onUpdate: show }, 0)
            .to(sky.film, { hours: -SPIN_H, duration: BACK_S, ease: "power3.in" }, 0)
            // (the new sky comes as the old one is wound back, not once the years are: they take a
            // second more, and the sky stood still for it)
            .add(() => setGiven(to), BACK_S)
            .fromTo(sky.film, { hours: SPIN_H }, { hours: 0, duration: REST_S, ease: "power3.out", immediateRender: false }, BACK_S)
            .to(year.current, { autoAlpha: 0, scale: 1.25, duration: 0.7, clearProps: "scale" }, "-=1.1");
        await film.then();
    };
    const ask = async (asked: Asked) => {
        setBusy(true);
        window.scrollTo({ top: 0 });
        setSays("");
        setBirth(null);
        sky.mark(null);
        try {
            const born = momentOf(asked.date, asked.time, asked.town.zone);
            const [now, then, stars] = await Promise.all([skyAt(new Date(), asked.town), skyAt(born, asked.town), fetchJson<Record<string, BirthStar>>("/sky/birthday-stars.json")]);
            await wind(asked, now, then);
            const star = starOf(born, stars);
            if (star) sky.mark([star[0], star[2], star[3], star[4], star[5]]);
            setBirth({ asked, sky: then, star });
        } catch {
            setSays("That sky couldn't be worked out just now. Try again?");
        } finally {
            setBusy(false);
        }
    };
    return { sky, birth, busy, says, year, ask, again: () => setBirth(null) };
}

export function Birthday() {
    const page = useRef<HTMLDivElement>(null);
    const { sky, birth, busy, says, year, ask, again } = useBirth();
    useEntrance(page);
    // (the entrance is made once: coming back from a sky, the form is simply there)
    const been = useRef(false);
    if (birth) been.current = true;
    // (the stars drift by behind the dials as the years are turned)
    const stars = useRef<HTMLDivElement>(null);
    const drift = useCallback((y: number) => void gsap.to(stars.current, { xPercent: Math.min(0, y - 2026) * 0.22, duration: isCalm() ? 0 : 1.4, ease: "power2.out", overwrite: true }), []);
    const find = (az: number, alt: number) => sky.aim.goTo(az, alt);
    return (
        <div ref={page} data-in={been.current ? "" : undefined} className="relative min-h-dvh bg-[#04070a] text-white">
            {/* (on a phone it has the top of the screen to itself once there's a sky to see) */}
            <div className={`fixed inset-x-0 top-0 overflow-hidden lg:h-dvh ${busy || birth ? "h-[56dvh]" : "h-dvh"}`}>
                <div ref={stars} aria-hidden className="absolute inset-y-0 left-0 w-[140%] bg-[url(/arcade/sky.webp)] bg-[length:max(230vw,2600px)_auto] bg-[position:46%_38%] opacity-60" />
                <canvas ref={sky.canvas} aria-hidden className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${busy || birth ? "" : "opacity-0"}`} />
                <canvas ref={sky.chart} tabIndex={birth ? 0 : -1} aria-label="The sky that night. Drag it, or use the arrow keys, to look round." className={`absolute inset-0 h-full w-full cursor-grab touch-pan-y transition-opacity duration-700 focus-visible:outline-none active:cursor-grabbing ${birth ? "" : "pointer-events-none"} ${busy || birth ? "" : "opacity-0"}`} />
                <div aria-hidden className={`pointer-events-none absolute inset-0 bg-gradient-to-b to-[#04070a] lg:bg-gradient-to-r ${busy || birth ? "from-black/40 via-transparent via-20%" : "from-black/80 via-black/55"} lg:from-black/90 lg:via-black/55 lg:via-35% lg:to-transparent lg:to-60%`} />
                <p ref={year} aria-hidden className="pointer-events-none invisible absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-[clamp(7.5rem,19vw,17rem)] font-bold leading-none tabular-nums text-white/90 [text-shadow:0_0_80px_#000] lg:left-[64%]" />
            </div>
            <div className="pointer-events-none relative max-w-xl px-5 pb-16 pt-6 md:px-8 lg:pt-9 [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_form]:pointer-events-auto">
                <HomeLink className="text-sm text-neutral-300 transition-colors hover:text-teal-200" />
                <h1 data-enter="title" className={`mt-4 font-display text-[clamp(2.3rem,4.8vw,3.9rem)] font-bold leading-[0.98] tracking-tight ${busy || birth ? "max-lg:hidden" : ""}`}>
                    The sky the night you were born
                </h1>
                {birth ? (
                    <div className="mt-8 max-lg:mt-[50dvh]">
                        <Story birth={birth} onFind={find} />
                        <button type="button" onClick={again} className="mt-7 h-11 rounded-lg bg-amber-200 px-5 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                            Another birthday
                        </button>
                    </div>
                ) : (
                    <>
                        <p data-enter className={`mt-3 max-w-md text-base leading-snug text-neutral-200 lg:text-lg ${busy ? "max-lg:!hidden" : ""}`}>Every star and planet as they really stood over your town, and the one star whose light set out toward you around that day.</p>
                        <div data-enter className={`mt-7 ${busy ? "max-lg:!hidden" : ""}`}>
                            <Ask busy={busy} onAsk={(a) => void ask(a)} onYear={drift} />
                            <p role="status" className="mt-2 text-[15px] text-amber-200">
                                {says}
                            </p>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
