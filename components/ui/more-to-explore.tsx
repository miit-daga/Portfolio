"use client";
import { EXPERIMENTS, type Page } from "@/constants/experiments";
import { TILE_PREVIEWS } from "@/constants/tile-previews";
import { trackEvent } from "@/lib/track";

// The site's other pages, above the footer, each by a picture of what's on it
// (public/pages): the experiments in rows of two and three, then the rest.

type Tile = Pick<Page, "href" | "event" | "title" | "line" | "newTab">;
const PAGES: Tile[] = [
    { href: "/bugs", event: "bugs_link", title: "Meet the bugs I fixed", line: "In Mongoose, NestJS and more. Run into them yourself" },
    { href: "/arcade", event: "arcade_link", title: "Crew arcade", line: "Space games under real NASA skies", newTab: true },
    { href: "/isro", event: "isro_link", title: "India in space", line: "ISRO's satellites, live, and its journeys to scale" },
    { href: "/time-machine", event: "time_machine_link", title: "Time machine", line: "How this site grew since March 2025" },
];
// (two that are all words)
const READING: Tile[] = [
    { href: "/log", event: "log_link", title: "Engineering log", line: "How this site is built" },
    { href: "/status", event: "status_link", title: "Mission status", line: "The machinery behind it, live" },
];

const opens = ({ event, newTab }: Tile) => ({ onClick: () => trackEvent(event, { from: "footer" }), ...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {}) });

function Picture(tile: Tile & { big?: boolean; near: boolean }) {
    const { href, title, line, big, near } = tile;
    return (
        <a
            href={href}
            {...opens(tile)}
            className={`group relative flex h-full items-end overflow-hidden rounded-2xl bg-neutral-900 outline outline-1 -outline-offset-1 outline-white/10 transition-[outline-color] duration-300 hover:outline-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 ${big ? "min-h-[190px] sm:min-h-[310px]" : "min-h-[190px] sm:min-h-[240px]"}`}
        >
            {/* the picture in a few soft colours, there from the start */}
            <span aria-hidden className="absolute -inset-4 bg-cover bg-top blur-lg" style={{ backgroundImage: `url(${TILE_PREVIEWS[href]})` }} />
            {/* (fetched well before it's reached, behind everything else) */}
            {/* eslint-disable-next-line @next/next/no-img-element -- about 15 KB each, cut to size beforehand */}
            <img src={`/pages${href}.webp`} alt="" width={720} height={450} loading={near ? "eager" : "lazy"} fetchPriority="low" decoding="async" className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.05] motion-reduce:transform-none" />
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-[64%] bg-gradient-to-t from-black/95 via-black/60 to-transparent" />
            <span className="relative p-4 sm:p-5">
                <span className={`font-display block font-bold leading-tight text-white ${big ? "text-lg sm:text-[26px]" : "text-base sm:text-lg"}`}>{title}</span>
                <span className="mt-1 block text-[13px] leading-snug text-neutral-300 max-sm:hidden sm:text-sm">{line}</span>
            </span>
        </a>
    );
}

const Heading = ({ id, children }: { id: string; children: string }) => (
    <h2 id={id} data-sky-avoid className="font-display mb-5 w-fit text-3xl font-bold tracking-tight text-neutral-50 md:text-4xl">
        {children}
    </h2>
);

// Two wide, then three, then two again
const isBig = (i: number) => i % 5 < 2;

/** `near`: the visitor is a section or two away. */
export function MoreToExplore({ near }: { near: boolean }) {
    return (
        <>
            <nav aria-labelledby="experiments" className="mx-auto mt-24 w-full max-w-6xl px-4 sm:px-6">
                <Heading id="experiments">Experiments</Heading>
                <ul className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-6">
                    {EXPERIMENTS.map((p, i) => (
                        // (an odd number of them: on a phone the first has a row to itself)
                        <li key={p.href} className={`max-lg:first:col-span-2 ${isBig(i) ? "lg:col-span-3" : "lg:col-span-2"}`}>
                            <Picture {...p} big={isBig(i)} near={near} />
                        </li>
                    ))}
                </ul>
            </nav>
            <nav aria-labelledby="more-to-explore" className="mx-auto mt-16 w-full max-w-6xl px-4 sm:px-6">
                <Heading id="more-to-explore">More to explore</Heading>
                <ul className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
                    {PAGES.map((p) => (
                        <li key={p.href}>
                            <Picture {...p} near={near} />
                        </li>
                    ))}
                </ul>
                <ul className="mt-5 flex flex-wrap gap-x-10 gap-y-2.5">
                    {READING.map((p) => (
                        <li key={p.href} data-sky-avoid>
                            <a href={p.href} {...opens(p)} className="group inline-flex flex-wrap items-baseline gap-x-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">
                                <span className="font-display text-lg font-bold text-white underline decoration-white/30 underline-offset-4 transition-colors group-hover:decoration-teal-300">{p.title}</span>
                                <span className="text-sm text-neutral-400">{p.line}</span>
                            </a>
                        </li>
                    ))}
                </ul>
            </nav>
        </>
    );
}
