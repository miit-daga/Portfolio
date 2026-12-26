"use client";
import { IconActivityHeartbeat, IconBrowser, IconDeviceGamepad2, IconHourglass, IconMailFast, IconNotebook, IconSatellite, IconSunHigh, IconVinyl, type Icon } from "@tabler/icons-react";
import { trackEvent } from "@/lib/track";

// The site's other pages, as small cards above the footer: its experiments, then the rest.

type Page = { href: string; event: string; title: string; line: string; Icon: Icon; rgb: string; newTab?: boolean };

const EXPERIMENTS: Page[] = [
    { href: "/lightspeed", event: "lightspeed_link", title: "The slowest inbox", line: "Messages to the stars, at the speed of light", Icon: IconMailFast, rgb: "251,191,36" },
    { href: "/gravity", event: "gravity_link", title: "Two windows, one gravity", line: "Drag two browser windows together and make a black hole", Icon: IconBrowser, rgb: "125,180,255" },
    { href: "/star", event: "star_link", title: "Kept alive by visitors", line: "One star, fed by every visit. If nobody comes, it dies", Icon: IconSunHigh, rgb: "253,186,116" },
    { href: "/record", event: "record_link", title: "Your visit, on a record", line: "What you do here becomes a tune, grooves and a sleeve", Icon: IconVinyl, rgb: "253,230,138" },
];
const PAGES: Page[] = [
    { href: "/arcade", event: "arcade_link", title: "Crew arcade", line: "Space games under real NASA skies", Icon: IconDeviceGamepad2, rgb: "45,212,191", newTab: true },
    { href: "/isro", event: "isro_link", title: "India in space", line: "ISRO's satellites, live, and its journeys to scale", Icon: IconSatellite, rgb: "251,146,60" },
    { href: "/time-machine", event: "time_machine_link", title: "Time machine", line: "How this site grew since March 2025", Icon: IconHourglass, rgb: "167,139,250" },
    { href: "/status", event: "status_link", title: "Mission status", line: "The machinery behind this site, live", Icon: IconActivityHeartbeat, rgb: "52,211,153" },
    { href: "/log", event: "log_link", title: "Engineering log", line: "How this site is built", Icon: IconNotebook, rgb: "96,165,250" },
];

function Card({ href, event, title, line, Icon, rgb, newTab }: Page) {
    return (
        <a
            href={href}
            onClick={() => trackEvent(event, { from: "footer" })}
            {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            style={{ ["--c" as string]: rgb }}
            className="group flex h-full flex-col rounded-2xl border border-white/10 bg-neutral-950/85 p-4 transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[rgba(var(--c),0.55)] hover:bg-neutral-950/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(var(--c),0.8)] motion-reduce:transform-none"
        >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[rgba(var(--c),0.3)] bg-[rgba(var(--c),0.1)] text-[rgb(var(--c))]">
                <Icon className="h-5 w-5" stroke={1.7} aria-hidden />
            </span>
            <span className="font-display mt-3 text-base font-bold text-white">{title}</span>
            <span className="mt-1 text-sm leading-snug text-neutral-400 transition-colors group-hover:text-neutral-300">{line}</span>
        </a>
    );
}

const Heading = ({ id, children }: { id: string; children: string }) => (
    <p id={id} data-sky-avoid className="mx-auto mb-5 w-fit font-mono text-[11px] uppercase tracking-[0.3em] text-amber-300/90">
        {children}
    </p>
);

export function MoreToExplore() {
    return (
        <>
            <nav aria-labelledby="experiments" className="mx-auto mt-20 w-full max-w-5xl px-4">
                <Heading id="experiments">Experiments</Heading>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {EXPERIMENTS.map((p) => (
                        <li key={p.href}>
                            <Card {...p} />
                        </li>
                    ))}
                </ul>
            </nav>
            <nav aria-labelledby="more-to-explore" className="mx-auto mt-12 w-full max-w-5xl px-4">
                <Heading id="more-to-explore">More to explore</Heading>
                {/* Five in a row from lg; two then three on tablets; on phones the first takes the full width */}
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-6 lg:grid-cols-5">
                    {PAGES.map((p, i) => (
                        <li key={p.href} className={`${i === 0 ? "col-span-2" : ""} ${i < 2 ? "md:col-span-3" : "md:col-span-2"} lg:col-span-1`}>
                            <Card {...p} />
                        </li>
                    ))}
                </ul>
            </nav>
        </>
    );
}
