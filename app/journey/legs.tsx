"use client";
import { useRef } from "react";
import { gsap, useMotion } from "@/lib/motion";
import { byAir } from "@/lib/ring";
import { packetsIn, type Leg } from "@/lib/trip";
import type { Trip } from "./measure";

// What was measured, a part at a time, as the globe gets to it (journey.tsx).

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const ms = (n: number) => (n < 10 ? n.toFixed(1) : whole.format(n));
const near10 = (km: number) => whole.format(Math.round(km / 10) * 10);

/** How long it took, beside how long light would need. */
function Bars({ leg }: { leg: Leg }) {
    const row = (name: string, value: number, tone: string) => (
        <div className="grid grid-cols-[6.5rem_1fr_4.2rem] items-center gap-3 text-[13px]">
            <span className="text-neutral-400">{name}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <span data-bar className={`block h-full origin-left rounded-full ${tone}`} style={{ width: `${Math.min(100, (value / Math.max(leg.ms, leg.light)) * 100)}%` }} />
            </span>
            <span className="text-right tabular-nums text-neutral-200">{ms(value)} ms</span>
        </div>
    );
    return (
        <div className="mt-3 space-y-1.5">
            {row("It took", leg.ms, "bg-amber-200")}
            {row("Light alone", leg.light, "bg-sky-300")}
        </div>
    );
}

function Part({ title, big, children }: { title: string; big: string; children: React.ReactNode }) {
    const box = useRef<HTMLElement>(null);
    useMotion(box, () => {
        gsap.from("[data-in]", { y: 16, opacity: 0, duration: 0.55, ease: "power2.out", stagger: 0.08 });
        gsap.from("[data-bar]", { scaleX: 0, duration: 1, ease: "power2.out", stagger: 0.15, delay: 0.3 });
    });
    return (
        <section ref={box}>
            <h2 data-in className="text-[15px] text-neutral-300">
                {title}
            </h2>
            <p data-in className="font-display text-3xl font-bold tracking-tight">
                {big}
            </p>
            <div data-in className="mt-1.5 text-base leading-snug text-neutral-200">
                {children}
            </div>
        </section>
    );
}

export function NearPart({ leg }: { leg: Leg }) {
    return (
        <Part title={`${leg.from.name} to ${leg.to.name}, ${near10(leg.km)} km`} big={`${ms(leg.ms)} ms, there and back`}>
            Light in a cable laid straight would need {ms(leg.light)}. The rest is bends in the route, and a short wait at every box along it. An airliner takes {byAir(leg.km)}, one way.
            <Bars leg={leg} />
        </Part>
    );
}

export function KeptPart({ place, page }: { place: string; page: Trip["page"] }) {
    const { bytes, looked, opened } = page;
    return (
        <Part title={`${place} had it ready`} big={bytes ? `${whole.format(bytes / 1024)} KB, in ${whole.format(packetsIn(bytes))} packets` : "No farther than that"}>
            A copy of this page is kept there, so it came no farther.
            {opened > 1 ? ` First your browser had to find the address, ${ms(looked)} ms, and open a safe line, ${ms(opened)}.` : " Your browser had a line open already, and went straight to it."}
        </Part>
    );
}

export function FarPart({ leg }: { leg: Leg }) {
    return (
        <Part title={`${leg.from.name} to ${leg.to.name}, ${near10(leg.km)} km`} big={`${ms(leg.ms)} ms, there and back`}>
            Some things can&apos;t be kept ready, like who&apos;s on the site this minute. Those are made afresh in {leg.to.name}, and this is how long you wait for them. A blink takes about 150.
            <Bars leg={leg} />
        </Part>
    );
}
