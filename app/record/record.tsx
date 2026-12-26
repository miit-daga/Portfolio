"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { compose, decode, encode, mostly, toSteps, type Visit } from "@/lib/visit-record";
import { visitSoFar } from "@/lib/visit-tape";
import { dateOf, drawDisc, drawSleeve, fontsOf, lengthOf } from "./art";
import { play } from "./player";

// The record of a visit: pressed from what the visitor has done so far, or, by a link
// (?v=), from someone else's. Its sleeve, and the vinyl half out of it; played, it slides
// out and turns, and a light where the needle would be goes in toward the label.

// one pressed earlier, for someone who has only just come
const EARLIER = "FGCFFGKKKJLLOMOOSTTSSVVUWWaZaabbbbaZdefffegggijjijkkjdeeddcddcEF.htzmy.d.CYGNUS-41";
const SLEEVE = 1200; // drawn this big, shown smaller

type Shown = { visit: Visit; whose: "yours" | "theirs" | "example" };

function find(): Shown {
    const linked = decode(new URLSearchParams(window.location.search).get("v") ?? "");
    if (linked) return { visit: linked, whose: "theirs" };
    const own = visitSoFar(toSteps);
    return own ? { visit: own, whose: "yours" } : { visit: decode(EARLIER)!, whose: "example" };
}

function paint(cv: HTMLCanvasElement | null, draw: (g: CanvasRenderingContext2D, size: number) => void) {
    const g = cv?.getContext("2d");
    if (!cv || !g) return;
    cv.width = cv.height = SLEEVE;
    draw(g, SLEEVE);
}

function usePlayer(visit: Visit | null, needle: React.RefObject<HTMLDivElement | null>) {
    const playing = useRef<ReturnType<typeof play> | null>(null);
    const [on, setOn] = useState(false);
    const stop = useCallback(() => {
        playing.current?.stop();
        playing.current = null;
        setOn(false);
    }, []);
    useEffect(() => stop, [visit, stop]);
    useEffect(() => {
        if (!on) return;
        let raf = 0;
        const follow = () => {
            // (from the rim, in to where the grooves end)
            if (needle.current && playing.current) needle.current.style.left = `${(98.2 - 29 * playing.current.at()).toFixed(3)}%`;
            raf = requestAnimationFrame(follow);
        };
        raf = requestAnimationFrame(follow);
        return () => cancelAnimationFrame(raf);
    }, [on, needle]);
    const toggle = () => {
        if (on) return stop();
        if (!visit) return;
        playing.current = play(compose(visit), () => setOn(false));
        setOn(true);
    };
    return { on, toggle };
}

/** The whole thing as one picture, to keep or to send. */
function asPicture(sleeve: HTMLCanvasElement, disc: HTMLCanvasElement): Promise<Blob | null> {
    const cv = document.createElement("canvas");
    [cv.width, cv.height] = [1600, 1200];
    const g = cv.getContext("2d")!;
    g.fillStyle = "#070709";
    g.fillRect(0, 0, 1600, 1200);
    g.shadowColor = "rgba(0,0,0,0.9)";
    g.shadowBlur = 60;
    g.drawImage(disc, 560, 130, 940, 940);
    g.drawImage(sleeve, 100, 110, 980, 980);
    return new Promise((done) => cv.toBlob(done, "image/png"));
}

const TITLE = { yours: "Your visit, on a record", theirs: "Someone's visit, on a record", example: "Your visit, on a record" };

function Words({ shown }: { shown: Shown }) {
    const { visit: v, whose } = shown;
    const [first, second] = mostly(v);
    if (whose === "example") return <p>There isn&apos;t enough of your visit to press yet. Look around the site for a minute and come back: what you do becomes the tune, the grooves and the sleeve. Here&apos;s one pressed earlier.</p>;
    return (
        <p>
            {whose === "theirs" ? `${v.name} was here on ${dateOf(v)} for ${lengthOf(v)}` : `You're ${v.name}, and you've been here for ${lengthOf(v)}`}, mostly in {first.name}
            {second ? `, then ${second.name}` : ""}. Where {whose === "theirs" ? "they" : "you"} went set the chords, and how lively {whose === "theirs" ? "they were" : "you were"} set the notes and the grooves. No two visits come out the same.
        </p>
    );
}

export function VisitRecord() {
    const [shown, setShown] = useState<Shown | null>(null);
    const [said, setSaid] = useState("");
    const [sleeve, disc, needle] = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null), useRef<HTMLDivElement>(null)];
    const { on, toggle } = usePlayer(shown?.visit ?? null, needle);

    useEffect(() => setShown(find()), []);
    useEffect(() => {
        if (!shown) return;
        const press = () => {
            const fonts = fontsOf(document.body);
            paint(sleeve.current, (g, s) => drawSleeve(g, s, shown.visit, fonts));
            paint(disc.current, (g, s) => drawDisc(g, s, shown.visit, fonts));
        };
        press();
        // (again with the site's own lettering, if that's still on its way)
        document.fonts.ready.then(press);
    }, [shown, sleeve, disc]);

    const tell = (s: string) => {
        setSaid(s);
        window.setTimeout(() => setSaid(""), 2500);
    };
    const link = () => `${window.location.origin}/record?v=${encode(shown!.visit)}`;
    const share = async () => {
        const data = { title: "A visit, on a record", url: link() };
        try {
            if (window.matchMedia("(pointer: coarse)").matches && navigator.share) return await navigator.share(data);
            await navigator.clipboard.writeText(data.url);
            tell("Link copied");
        } catch {
            /* they thought better of it */
        }
    };
    const keep = async () => {
        const blob = sleeve.current && disc.current && (await asPicture(sleeve.current, disc.current));
        if (!blob) return;
        const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `${shown!.visit.name.toLowerCase()}-miitdaga.png` });
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
    const own = () => {
        window.history.replaceState(null, "", "/record");
        setShown(find());
    };
    const button = "h-11 rounded-lg border border-white/20 bg-white/[0.04] px-5 text-[15px] text-white transition-colors hover:border-white/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200";
    return (
        <div className="mx-auto flex min-h-dvh max-w-7xl flex-col px-5 pb-12 pt-7 md:px-8 lg:pt-9">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="w-fit text-sm text-neutral-300 transition-colors hover:text-teal-200">
                ← Miit Daga
            </a>
            <div className="grid flex-1 items-center gap-10 pt-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-14">
                {/* the sleeve, and the vinyl coming out of it */}
                <div className="relative mx-auto aspect-[1.52] w-full max-w-[760px]" data-on={on || undefined}>
                    <div className={`absolute right-0 top-[3%] aspect-square h-[94%] transition-transform duration-1000 ease-[cubic-bezier(0.3,0.8,0.3,1)] ${on ? "translate-x-0" : "-translate-x-[17%]"}`}>
                        <canvas ref={disc} aria-hidden className="h-full w-full animate-[spin_1.8s_linear_infinite] rounded-full shadow-[0_30px_60px_-20px_#000] motion-reduce:animate-none" style={{ animationPlayState: on ? "running" : "paused" }} />
                        {/* light on the grooves: it stays where it is as they turn under it */}
                        <div
                            aria-hidden
                            className="absolute inset-0 rounded-full mix-blend-screen"
                            style={{
                                background: "conic-gradient(from 24deg, transparent 0deg, rgba(255,255,255,0.03) 14deg, rgba(255,255,255,0.3) 31deg, rgba(255,255,255,0.05) 46deg, transparent 66deg, transparent 176deg, rgba(200,215,255,0.04) 190deg, rgba(210,222,255,0.24) 211deg, rgba(255,255,255,0.04) 228deg, transparent 250deg)",
                                maskImage: "radial-gradient(closest-side, transparent 34.5%, #000 35.5%, #000 98.5%, transparent 99.5%)",
                                WebkitMaskImage: "radial-gradient(closest-side, transparent 34.5%, #000 35.5%, #000 98.5%, transparent 99.5%)",
                            }}
                        />
                        <div ref={needle} aria-hidden className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-100 shadow-[0_0_14px_5px_rgba(253,230,138,0.65)] transition-opacity duration-500 ${on ? "opacity-100" : "opacity-0"}`} style={{ left: "98.2%" }} />
                    </div>
                    <canvas ref={sleeve} role="img" aria-label={shown ? `The sleeve of ${shown.visit.name}'s record` : undefined} className="absolute left-0 top-0 aspect-square h-full rounded-[3px] bg-neutral-900 shadow-[18px_12px_50px_-6px_rgba(0,0,0,0.9)]" />
                </div>
                <div>
                    <h1 className="font-display text-[clamp(2.1rem,4vw,3.4rem)] font-bold leading-[1] tracking-tight">{TITLE[shown?.whose ?? "yours"]}</h1>
                    <div className="mt-4 min-h-[8em] max-w-lg text-base leading-relaxed text-neutral-300 lg:text-[17px]">{shown && <Words shown={shown} />}</div>
                    <div className="mt-6 flex flex-wrap items-center gap-2.5">
                        <button type="button" onClick={toggle} disabled={!shown} className="h-11 min-w-[7.5rem] rounded-lg bg-amber-200 px-6 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                            {on ? "Stop" : "Play it"}
                        </button>
                        {shown?.whose !== "example" && (
                            <>
                                <button type="button" onClick={share} className={button}>
                                    Share it
                                </button>
                                <button type="button" onClick={keep} className={button}>
                                    Save the picture
                                </button>
                            </>
                        )}
                        {shown?.whose === "theirs" && (
                            <button type="button" onClick={own} className="h-11 px-3 text-[15px] text-amber-100 hover:text-white">
                                Press your own
                            </button>
                        )}
                        <span role="status" className="text-sm text-amber-100">
                            {said}
                        </span>
                    </div>
                    <p className="mt-6 max-w-lg text-sm leading-relaxed text-neutral-500">It&apos;s pressed here, in your browser. Nothing about your visit is sent anywhere: a shared link holds the whole record.</p>
                </div>
            </div>
        </div>
    );
}
