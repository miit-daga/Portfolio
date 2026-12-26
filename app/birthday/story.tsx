"use client";
import { useRef } from "react";
import { carried, moonSaid, onMars, starFor, yearsSince, type BirthStar } from "@/lib/birthday";
import { gsap, useMotion } from "@/lib/motion";
import { altOf, azOf, bodyAt, starAt, through, windOf, type SkyNow } from "@/lib/telescope";
import type { Asked } from "./ask";

// What that sky held, and what has happened since.

export type Birth = { asked: Asked; sky: SkyNow; star: BirthStar | null };
const whole = new Intl.NumberFormat("en-US");
const long = (d: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);

/** What was up: the Moon's face, and the planets over the horizon. */
function upThen({ bodies, turn }: SkyNow) {
    const lon = (n: string) => {
        const [ra, dec] = bodies.find((b) => b.name === n)?.now ?? [0, 0];
        const v = starAt(ra, dec);
        // (round the Sun's own path, which leans 23.4 degrees)
        return (Math.atan2(v[1] * 0.91748 + v[2] * 0.39778, v[0]) * 180) / Math.PI;
    };
    const high = (n: string) => altOf(through(turn, bodyAt(bodies.find((b) => b.name === n)!, 0)));
    const planets = ["Venus", "Jupiter", "Mars", "Saturn", "Mercury"].filter((n) => high(n) > 0);
    return { moon: moonSaid(lon("Moon") - lon("Sun")), moonUp: high("Moon") > 0, planets, day: high("Sun") > -1 };
}
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

function skySaid(sky: SkyNow) {
    const { moon, moonUp, planets, day } = upThen(sky);
    const were = planets.length ? `${list(planets)} ${planets.length > 1 ? "were" : "was"} up` : "None of the bright planets was up";
    return `There was ${moon}${moonUp ? "" : ", below the horizon just then"}. ${were}${day ? ", hidden by daylight" : ""}.`;
}

/** A big number, counted up to. */
function Count({ to, unit }: { to: number; unit: string }) {
    const box = useRef<HTMLSpanElement>(null);
    useMotion(box, (el) => {
        const n = { now: 0 };
        gsap.to(n, { now: to, duration: 2.2, delay: 0.5, ease: "power2.out", onUpdate: () => (el.textContent = `${whole.format(Math.round(n.now))} ${unit}`) });
    }, to);
    return (
        <>
            <span ref={box} aria-hidden>
                {whole.format(to)} {unit}
            </span>
            <span className="sr-only">
                {whole.format(to)} {unit}
            </span>
        </>
    );
}

export function Story({ birth, onFind }: { birth: Birth; onFind: (az: number, alt: number) => void }) {
    const box = useRef<HTMLDivElement>(null);
    const { sky, star, asked } = birth;
    const [born, now] = [new Date(sky.at), new Date()];
    useMotion(box, () => void gsap.from("[data-part]", { y: 18, opacity: 0, duration: 0.7, ease: "power2.out", stagger: 0.16 }), sky.at);
    const mars = onMars(born, now);
    const at = star && through(sky.turn, starAt(star[2], star[3]));
    return (
        <div ref={box} className="max-w-md space-y-6">
            <div data-part>
                <h2 className="font-display text-2xl font-bold leading-tight lg:text-3xl">{long(new Date(asked.date))}</h2>
                <p className="mt-1 text-[15px] text-amber-100">
                    {asked.time}, over {asked.town.name}
                </p>
                <p className="mt-2 text-base leading-snug text-neutral-200">{skySaid(sky)}</p>
            </div>
            {star && at && (
                <div data-part>
                    <h3 className="text-sm text-neutral-400">Your birthday star</h3>
                    <p className="font-display text-2xl font-bold text-amber-100">{star[0]}</p>
                    <p className="mt-1 text-base leading-snug text-neutral-200">
                        It&apos;s {star[5]} light-years away, in {star[1]}. The light you&apos;d see from it tonight set out about when you were born, and has been travelling ever since.
                    </p>
                    <button type="button" onClick={() => onFind(azOf(at), altOf(at))} className="mt-2.5 h-10 rounded-lg border border-white/25 bg-black/50 px-4 text-sm transition-colors hover:border-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                        {altOf(at) > 0 ? `Find it: it was in the ${windOf(azOf(at))}` : "Find it: it was below the horizon"}
                    </button>
                </div>
            )}
            <div data-part>
                <h3 className="text-sm text-neutral-400">Since then, round the Sun</h3>
                <p className="font-display text-2xl font-bold tabular-nums">
                    <Count to={Math.round(carried(born, now) / 1e6)} unit="million km" />
                </p>
                <p className="mt-1 text-base leading-snug text-neutral-200">
                    That&apos;s how far the Earth has carried you. On Mars you&apos;d be {mars.age}, and you&apos;d turn {mars.age + 1} on {long(mars.next)}.
                </p>
            </div>
        </div>
    );
}

export const starOf = (born: Date, stars: Record<string, BirthStar>) => starFor(yearsSince(born, new Date()), stars);
