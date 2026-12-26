"use client";
import { useCallback, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { gsap, riseWords, useEntrance, useMotion } from "@/lib/motion";
import { altOf, azOf } from "@/lib/telescope";
import { Eyepiece } from "./eyepiece";
import { calledOf, canWriteTo, said, whereabouts, type Thing } from "./things";
import { useSky, type Found } from "./use-sky";

// The phone as a telescope: held up, it shows what's in the sky behind it, as it is now,
// where the visitor is. On a computer the same sky is dragged about, with a code to
// open it on a phone.

const BUTTON = "h-11 shrink-0 rounded-lg border border-white/25 bg-black/60 px-4 text-[15px] text-white transition-colors hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-200";
const MAIN = "h-12 rounded-lg bg-teal-300 px-6 text-base font-semibold text-neutral-950 transition-colors hover:bg-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60";
const WORTH = ["moon", "planet", "station", "sun"];

/** What the ring has found, and what can be done with it. */
function Readout({ found, onCloser }: { found: Found | null; onCloser: (f: Found) => void }) {
    const box = useRef<HTMLDivElement>(null);
    const thing = found?.thing;
    useMotion(box, () => {
        riseWords("[data-name]");
        gsap.from("[data-more]", { y: 10, opacity: 0, duration: 0.45, stagger: 0.06, delay: 0.08 });
    }, thing?.id ?? "");
    if (!found || !thing) return <p className="text-base text-neutral-300">Put something in the ring to see what it is.</p>;
    const post = canWriteTo(thing);
    return (
        <div key={thing.id} ref={box}>
            <p data-name className="font-display text-2xl font-bold leading-tight lg:text-3xl">
                {calledOf(thing)}
            </p>
            <p data-more className="mt-0.5 text-[15px] text-teal-100">
                {whereabouts(thing)}
            </p>
            <p data-more className="mt-1.5 max-w-md text-[15px] leading-snug text-neutral-200">
                {said(thing)}
            </p>
            {(thing.picture || post) && (
                <div data-more className="mt-3 flex flex-wrap gap-2">
                    {thing.picture && (
                        <button type="button" onClick={() => onCloser(found)} className={BUTTON}>
                            Look closer
                        </button>
                    )}
                    {post && (
                        <a href="/lightspeed" className={`${BUTTON} grid place-items-center`}>
                            Send it a message
                        </a>
                    )}
                </div>
            )}
        </div>
    );
}

/** What's worth finding just now, the highest first. */
function Finder({ things, onSeek }: { things: Thing[]; onSeek: (t: Thing) => void }) {
    const worth = things.filter((t) => WORTH.includes(t.kind)).sort((a, b) => b.v[2] - a.v[2]);
    if (!worth.length) return null;
    return (
        <ul aria-label="Find" className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {worth.map((t) => (
                <li key={t.id}>
                    <button type="button" onClick={() => onSeek(t)} className={`${BUTTON} h-10 whitespace-nowrap px-3 text-sm ${t.v[2] < 0 ? "opacity-55" : ""}`}>
                        {t.id}
                        {t.v[2] < 0 && <span className="sr-only"> (below the horizon)</span>}
                    </button>
                </li>
            ))}
        </ul>
    );
}

const timeOf = (t: number) => new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).format(t);

type Asked = "not yet" | "asking" | "yes" | "no";

/** The words before it starts: on a phone they give way to the sky once it does. */
function Welcome({ city, asked, onStart }: { city: string | null; asked: Asked; onStart: () => void }) {
    return (
        <div className="pointer-events-auto max-w-md [text-shadow:0_1px_10px_#000]">
            <h1 data-enter="title" className="font-display text-[clamp(2.2rem,4.6vw,3.7rem)] font-bold leading-[0.98] tracking-tight">
                Your phone is a telescope
            </h1>
            <p data-enter className="mt-3 text-base leading-snug text-neutral-200 lg:text-lg">
                Hold it up to the sky, and it shows what&apos;s behind it, right now, over {city ?? "Kolkata"}: the planets, the stars and the Space Station. By day too, when you can&apos;t see them yourself.
            </p>
            <div data-enter className="mt-5 lg:hidden">
                <button type="button" onClick={onStart} disabled={asked === "asking"} className={MAIN}>
                    {asked === "asking" ? "Finding north" : "Hold it up to the sky"}
                </button>
            </div>
            <div data-enter className="mt-5 hidden items-center gap-4 lg:flex">
                <div className="rounded-lg bg-white p-2">
                    <QRCodeSVG value="https://miitdaga.in/sky" size={92} title="A code that opens this page on a phone" />
                </div>
                <p className="max-w-[15rem] text-[15px] leading-snug text-neutral-300">Scan this to open it on your phone. Here, drag the sky to look round it.</p>
            </div>
        </div>
    );
}

export function Sky() {
    const page = useRef<HTMLDivElement>(null);
    const { canvas, chart, aim, sky, down, found, clock, passing, seek, pass, things } = useSky();
    const [asked, setAsked] = useState<Asked>("not yet");
    const [closer, setCloser] = useState<Found | null>(null);
    const close = useCallback(() => setCloser(null), []);
    useEntrance(page);
    const start = async () => {
        setAsked("asking");
        setAsked((await aim.start()) ? "yes" : "no");
    };
    const started = asked === "yes" || asked === "no";
    const sun = things().find((t) => t.kind === "sun");
    const day = sun && altOf(sun.v) > -4;
    return (
        <div ref={page} className="fixed inset-0 overflow-hidden bg-[#04070a] text-white">
            <div data-enter className="absolute inset-0">
                <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
                <canvas ref={chart} tabIndex={0} aria-label="The sky. Drag it, or use the arrow keys, to look round." className="absolute inset-0 h-full w-full cursor-grab touch-none focus-visible:outline-none active:cursor-grabbing" />
            </div>
            <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-[40rem] bg-gradient-to-r from-black/80 via-black/45 to-transparent lg:block" />
            <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent px-5 pb-10 pt-6 md:px-8 lg:bg-none lg:pt-9">
                <div className="flex items-baseline justify-between gap-4 text-sm text-neutral-300 [text-shadow:0_1px_8px_#000]">
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/" className="pointer-events-auto transition-colors hover:text-teal-200">
                        ← Miit Daga
                    </a>
                    <p className="text-right tabular-nums">{clock ? `${timeOf(clock)}${day ? ", in daylight" : ""}` : ""}</p>
                </div>
                <div className={`mt-4 ${started ? "hidden lg:block" : ""}`}>
                    <Welcome city={sky?.city ?? null} asked={asked} onStart={start} />
                </div>
                {asked === "no" && <p className="mt-3 max-w-xs text-[15px] text-amber-200 lg:hidden">This phone won&apos;t say which way it&apos;s pointing, so drag the sky instead.</p>}
            </div>
            <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/60 to-transparent px-5 pb-6 pt-14 md:px-8 lg:pointer-events-none lg:pb-8 ${started ? "" : "max-lg:hidden"}`}>
                <div className="min-h-[9.5rem] lg:pointer-events-auto lg:min-h-[10.5rem] lg:max-w-lg">{down ? <p className="text-base text-amber-200">Too cloudy to look things up just now. Try again in a moment.</p> : <Readout found={found} onCloser={setCloser} />}</div>
                <div data-enter className="mt-3 flex items-start gap-1.5 lg:pointer-events-auto">
                    <button type="button" onClick={pass} className={`${BUTTON} h-10 whitespace-nowrap border-amber-200/60 px-3 text-sm text-amber-100`}>
                        {passing ? "Back to now" : "Let a night pass"}
                    </button>
                    <div className="min-w-0">
                        <Finder things={things()} onSeek={(t) => seek(t.id, azOf(t.v), altOf(t.v))} />
                    </div>
                </div>
                {asked === "yes" && <p className="mt-2 text-[13px] text-neutral-400">{aim.knowsNorth() ? "If it's a little off, slide the sky sideways until it lines up." : "This phone has no compass: slide the sky sideways until the Moon or a bright star lines up."}</p>}
            </div>
            {closer && <Eyepiece thing={closer.thing} sunward={closer.sunward} onClose={close} />}
        </div>
    );
}
