"use client";
import { useState, type ComponentType, type CSSProperties } from "react";
import { AT_WORK, ON_MY_OWN, placesOf, usedAt, type Place } from "@/constants/skill-usage";
import { SKILL_ICONS } from "./skill-icons";

// The skills, each beside the work it went into. Point at one (or press it) and
// everywhere else it was used lights up with it.

type Pick = { on: string | null; kept: string | null; look: (skill: string | null) => void; keep: (skill: string) => void };

function Skill({ name, on, kept, look, keep }: Pick & { name: string }) {
    const it = SKILL_ICONS[name];
    const Icon = it?.Icon as ComponentType<{ className?: string; style?: CSSProperties }> | undefined;
    const lit = on === name;
    return (
        <button
            type="button"
            data-skill={name}
            aria-pressed={kept === name}
            onMouseEnter={() => look(name)}
            onMouseLeave={() => look(null)}
            onFocus={() => look(name)}
            onBlur={() => look(null)}
            onClick={() => keep(name)}
            className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-md px-2 text-[13.5px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b1d8b5] ${lit ? "bg-[#86bb8d]/25 text-white" : on ? "text-neutral-500" : "text-neutral-200 hover:text-white"}`}
        >
            {Icon && <Icon className={`h-[15px] w-[15px] shrink-0 transition-opacity duration-200 ${on && !lit ? "opacity-40" : ""}`} style={{ color: it.color }} />}
            {name}
        </button>
    );
}

function Row({ place, ...pick }: Pick & { place: Place }) {
    const skills = usedAt(place.label);
    const lit = !pick.on || skills.includes(pick.on);
    const name = <span className="font-display text-[17px] font-bold leading-tight text-white">{place.label}</span>;
    return (
        <li className="border-t border-white/10 py-4 first:border-t-0">
            <div className={`flex items-start gap-3.5 transition-opacity duration-200 ${lit ? "" : "opacity-40"}`}>
                {place.patch && (
                    // eslint-disable-next-line @next/next/no-img-element -- a 3 KB drawing
                    <img src={place.patch} alt="" loading="lazy" className="h-11 w-11 shrink-0" />
                )}
                <div className="min-w-0">
                    {place.href ? (
                        <a href={place.href} {...(place.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="underline decoration-white/0 underline-offset-4 transition-colors hover:decoration-[#b1d8b5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b1d8b5]">
                            {name}
                        </a>
                    ) : (
                        name
                    )}
                    <p className="mt-0.5 text-sm leading-snug text-neutral-400">{place.line}</p>
                </div>
            </div>
            <div className={`mt-2 flex flex-wrap gap-x-1 gap-y-0.5 ${place.patch ? "pl-[50px]" : "-ml-2"}`}>
                {skills.map((s) => (
                    <Skill key={s} name={s} {...pick} />
                ))}
            </div>
        </li>
    );
}

const count = (n: number) => ["no places", "one place", "two places", "three places", "four places", "five places", "six places"][n] ?? `${n} places`;

export function SkillsByPlace({ skills }: { skills: string[] }) {
    const [seen, setSeen] = useState<string | null>(null); // under the pointer
    const [kept, setKept] = useState<string | null>(null); // pressed, and left on
    const on = seen ?? kept;
    const pick: Pick = { on, kept, look: setSeen, keep: (s) => setKept((was) => (was === s ? null : s)) };
    const where = on ? placesOf(on) : [];
    const rest = skills.filter((s) => !placesOf(s).length);
    const list = (title: string, places: Place[]) => (
        <section>
            <h3 data-sky-avoid className="font-display border-b border-[#86bb8d]/50 pb-2.5 text-xl font-bold text-[#b1d8b5]">{title}</h3>
            <ul>
                {places.map((p) => (
                    <Row key={p.label} place={p} {...pick} />
                ))}
            </ul>
        </section>
    );
    return (
        <div className="rounded-3xl border border-white/10 bg-neutral-950/90 px-5 pb-6 pt-6 sm:px-9 sm:pt-8">
            <div className="grid gap-x-14 gap-y-8 lg:grid-cols-2">
                {list("At work", AT_WORK)}
                {list("On my own", ON_MY_OWN)}
            </div>
            <section className="mt-6 border-t border-white/10 pt-5">
                <h3 className="font-display text-[17px] font-bold text-white">Also at home with</h3>
                <div className="-ml-2 mt-1.5 flex flex-wrap gap-x-1 gap-y-0.5">
                    {rest.map((s) => (
                        <Skill key={s} name={s} {...pick} />
                    ))}
                </div>
            </section>
            {/* (always a line tall, so nothing moves as it changes) */}
            <p aria-live="polite" className="mt-5 min-h-[40px] text-sm leading-snug text-neutral-400 sm:min-h-[20px]">
                {on ? (
                    <>
                        <span className="font-medium text-[#b1d8b5]">{on}</span>
                        {where.length ? `: ${count(where.length)}. ${where.map((p) => p.label).join(", ")}` : ": here and there, rather than for any one of these"}
                    </>
                ) : (
                    "Point at a skill, or press it, to see everywhere I've used it."
                )}
            </p>
        </div>
    );
}
