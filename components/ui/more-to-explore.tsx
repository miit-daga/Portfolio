"use client";
import { IconActivityHeartbeat, IconDeviceGamepad2, IconHourglass, IconNotebook, IconSatellite } from "@tabler/icons-react";
import { trackEvent } from "@/lib/track";

// The site's other pages, as a row of small cards above the footer.

const PAGES = [
    { href: "/arcade", event: "arcade_link", title: "Crew arcade", line: "Space games under real NASA skies", Icon: IconDeviceGamepad2, rgb: "45,212,191", newTab: true },
    { href: "/isro", event: "isro_link", title: "India in space", line: "ISRO's satellites, live, and its journeys to scale", Icon: IconSatellite, rgb: "251,146,60" },
    { href: "/time-machine", event: "time_machine_link", title: "Time machine", line: "How this site grew since March 2025", Icon: IconHourglass, rgb: "167,139,250" },
    { href: "/status", event: "status_link", title: "Mission status", line: "The machinery behind this site, live", Icon: IconActivityHeartbeat, rgb: "52,211,153" },
    { href: "/log", event: "log_link", title: "Engineering log", line: "How this site is built", Icon: IconNotebook, rgb: "96,165,250" },
];

export function MoreToExplore() {
    return (
        <nav aria-labelledby="more-to-explore" className="mx-auto mt-20 w-full max-w-5xl px-4">
            <p id="more-to-explore" data-sky-avoid className="mx-auto mb-5 w-fit font-mono text-[11px] uppercase tracking-[0.3em] text-amber-300/90">
                More to explore
            </p>
            {/* Five in a row from lg; two then three on tablets; on phones the first takes the full width */}
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-6 lg:grid-cols-5">
                {PAGES.map(({ href, event, title, line, Icon, rgb, newTab }, i) => (
                    <li key={href} className={`${i === 0 ? "col-span-2" : ""} ${i < 2 ? "md:col-span-3" : "md:col-span-2"} lg:col-span-1`}>
                        <a
                            href={href}
                            onClick={() => trackEvent(event, { from: "footer" })}
                            {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                            style={{ ["--c" as string]: rgb }}
                            className="group flex h-full flex-col rounded-2xl border border-white/10 bg-neutral-950/70 p-4 backdrop-blur-md transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[rgba(var(--c),0.55)] hover:bg-neutral-950/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(var(--c),0.8)] motion-reduce:transform-none"
                        >
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[rgba(var(--c),0.3)] bg-[rgba(var(--c),0.1)] text-[rgb(var(--c))]">
                                <Icon className="h-5 w-5" stroke={1.7} aria-hidden />
                            </span>
                            <span className="font-display mt-3 text-base font-bold text-white">{title}</span>
                            <span className="mt-1 text-sm leading-snug text-neutral-400 transition-colors group-hover:text-neutral-300">{line}</span>
                        </a>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
