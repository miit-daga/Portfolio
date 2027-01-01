"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { compose, decode, encode, mostly, toSteps, type Visit } from "@/lib/visit-record";
import { visitSoFar } from "@/lib/visit-tape";
import { gsap, isCalm, useEntrance } from "@/lib/motion";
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
        // (from the rim, in to where the grooves end)
        const follow = () => {
            if (needle.current && playing.current) needle.current.style.left = `${(98.2 - 29 * playing.current.at()).toFixed(3)}%`;
        };
        gsap.ticker.add(follow);
        return () => gsap.ticker.remove(follow);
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

type Canvas = React.RefObject<HTMLCanvasElement | null>;
const IN_SLEEVE = -17; // how far it goes back in, in hundredths of its width
const GROOVES = "radial-gradient(closest-side, transparent 34.5%, #000 35.5%, #000 98.5%, transparent 99.5%)";
const LIGHT =
    "conic-gradient(from 24deg, transparent 0deg, rgba(255,255,255,0.03) 14deg, rgba(255,255,255,0.3) 31deg, rgba(255,255,255,0.05) 46deg, transparent 66deg, transparent 176deg, rgba(200,215,255,0.04) 190deg, rgba(210,222,255,0.24) 211deg, rgba(255,255,255,0.04) 228deg, transparent 250deg)";

/** The vinyl's movements: out of its sleeve and up to speed as a turntable is, and slowing to a stop before it goes back. */
function useVinyl(disc: Canvas, slide: React.RefObject<HTMLDivElement | null>, on: boolean) {
    const spin = useRef<gsap.core.Tween | null>(null);
    const out = useRef(false); // (whether the vinyl has been brought out to play)
    useEffect(() => {
        spin.current = gsap.to(disc.current, { rotation: 360, duration: 1.8, ease: "none", repeat: -1, paused: true });
        // (it comes partway out as the page opens)
        gsap.fromTo(slide.current, { xPercent: 3 * IN_SLEEVE }, { xPercent: IN_SLEEVE, duration: isCalm() ? 0 : 1.3, delay: 0.5, ease: "power3.out" });
        return () => void spin.current?.revert();
    }, [disc, slide]);
    useEffect(() => {
        const [turn, calm] = [spin.current, isCalm()];
        if (!turn || (!on && !out.current)) return;
        out.current = on;
        gsap.to(slide.current, { xPercent: on ? 0 : IN_SLEEVE, duration: calm ? 0 : 1.1, delay: on || calm ? 0 : 0.7, ease: "power3.inOut", overwrite: true });
        if (calm) return;
        // (from all but still: at exactly 0, GSAP makes up the wait in one jump)
        if (on) gsap.fromTo(turn.play(), { timeScale: 0.001 }, { timeScale: 1, duration: 1.5, delay: 0.5, ease: "power1.in", overwrite: true });
        else gsap.to(turn, { timeScale: 0, duration: 1.1, ease: "power2.out", overwrite: true, onComplete: () => void turn.pause() });
    }, [on, slide]);
}

/** Tilts toward the pointer, a little, as a thing on a table would if it were pressed. */
function useTilt(box: React.RefObject<HTMLDivElement | null>) {
    useEffect(() => {
        const el = box.current;
        if (!el || isCalm() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        gsap.set(el, { transformPerspective: 1100 });
        const [across, up] = ["rotationY", "rotationX"].map((p) => gsap.quickTo(el, p, { duration: 0.7, ease: "power3.out" }));
        const move = (e: PointerEvent) => {
            across((e.clientX / window.innerWidth - 0.5) * 9);
            up((0.5 - e.clientY / window.innerHeight) * 7);
        };
        window.addEventListener("pointermove", move, { passive: true });
        return () => {
            window.removeEventListener("pointermove", move);
            gsap.killTweensOf(el);
        };
    }, [box]);
}

/** The sleeve, and the vinyl coming out of it. */
function Cover({ shown, on, sleeve, disc, needle }: { shown: Shown | null; on: boolean; sleeve: Canvas; disc: Canvas; needle: React.RefObject<HTMLDivElement | null> }) {
    const [box, slide] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
    useVinyl(disc, slide, on);
    useTilt(box);
    useEffect(() => {
        if (!shown) return;
        const press = () => {
            const fonts = fontsOf(document.body);
            paint(sleeve.current, (g, s) => drawSleeve(g, s, shown.visit, fonts));
            paint(disc.current, (g, s) => drawDisc(g, s, shown.visit, fonts));
        };
        press();
        // (again with the site's own lettering, if that's still on its way)
        void document.fonts.ready.then(press);
    }, [shown, sleeve, disc]);
    return (
        <div ref={box} data-enter className="relative mx-auto aspect-[1.52] w-full max-w-[760px]">
            <div ref={slide} className="absolute right-0 top-[3%] aspect-square h-[94%]">
                <canvas ref={disc} aria-hidden className="h-full w-full rounded-full shadow-[0_30px_60px_-20px_#000]" />
                {/* light on the grooves: it stays where it is as they turn under it */}
                <div aria-hidden className="absolute inset-0 rounded-full mix-blend-screen" style={{ background: LIGHT, maskImage: GROOVES, WebkitMaskImage: GROOVES }} />
                <div ref={needle} aria-hidden className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-100 shadow-[0_0_14px_5px_rgba(253,230,138,0.65)] transition-opacity duration-500 ${on ? "opacity-100" : "opacity-0"}`} style={{ left: "98.2%" }} />
            </div>
            <canvas ref={sleeve} role="img" aria-label={shown ? `The sleeve of ${shown.visit.name}'s record` : undefined} className="absolute left-0 top-0 aspect-square h-full rounded-[3px] bg-neutral-900 shadow-[18px_12px_50px_-6px_rgba(0,0,0,0.9)]" />
        </div>
    );
}

/** Sharing it, and keeping it as a picture. */
function Send({ visit, sleeve, disc }: { visit: Visit; sleeve: Canvas; disc: Canvas }) {
    const [copied, setCopied] = useState(false);
    const share = async () => {
        const url = `${window.location.origin}/record?v=${encode(visit)}`;
        try {
            if (window.matchMedia("(pointer: coarse)").matches && navigator.share) return await navigator.share({ title: "A visit, on a record", url });
            await navigator.clipboard.writeText(url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2500);
        } catch {
            /* they thought better of it */
        }
    };
    const keep = async () => {
        const blob = sleeve.current && disc.current && (await asPicture(sleeve.current, disc.current));
        if (!blob) return;
        const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `${visit.name.toLowerCase()}-miitdaga.png` });
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
    const button = "h-11 rounded-lg border border-white/20 bg-white/[0.04] px-5 text-[15px] text-white transition-colors hover:border-white/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200";
    return (
        <>
            <button type="button" onClick={share} className={button}>
                <span role="status">{copied ? "Link copied" : "Share it"}</span>
            </button>
            <button type="button" onClick={keep} className={button}>
                Save the picture
            </button>
        </>
    );
}

export function VisitRecord() {
    const [shown, setShown] = useState<Shown | null>(null);
    const [sleeve, disc, needle] = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null), useRef<HTMLDivElement>(null)];
    const { on, toggle } = usePlayer(shown?.visit ?? null, needle);
    useEffect(() => setShown(find()), []);
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page, shown?.whose);
    const own = () => {
        window.history.replaceState(null, "", "/record");
        setShown(find());
    };
    return (
        <div ref={page} className="mx-auto flex min-h-dvh max-w-7xl flex-col px-5 pb-12 pt-7 md:px-8 lg:pt-9">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="w-fit text-sm text-neutral-300 transition-colors hover:text-teal-200">
                ← Miit Daga
            </a>
            <div className="grid flex-1 items-center gap-10 pt-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-14">
                <Cover shown={shown} on={on} sleeve={sleeve} disc={disc} needle={needle} />
                <div>
                    <h1 key={shown?.whose} data-enter="title" className="font-display text-[clamp(2.1rem,4vw,3.4rem)] font-bold leading-[1] tracking-tight">{TITLE[shown?.whose ?? "yours"]}</h1>
                    <div data-enter className="mt-4 min-h-[8em] max-w-lg text-base leading-relaxed text-neutral-300 lg:text-[17px]">{shown && <Words shown={shown} />}</div>
                    <div data-enter className="mt-6 flex flex-wrap items-center gap-2.5">
                        <button type="button" onClick={toggle} disabled={!shown} className="h-11 min-w-[7.5rem] rounded-lg bg-amber-200 px-6 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                            {on ? "Stop" : "Play it"}
                        </button>
                        {shown && shown.whose !== "example" && <Send visit={shown.visit} sleeve={sleeve} disc={disc} />}
                        {shown?.whose === "theirs" && (
                            <button type="button" onClick={own} className="h-11 px-3 text-[15px] text-amber-100 hover:text-white">
                                Press your own
                            </button>
                        )}
                    </div>
                    <p data-enter className="mt-6 max-w-lg text-sm leading-relaxed text-neutral-500">It&apos;s pressed here, in your browser. Nothing about your visit is sent anywhere: a shared link holds the whole record.</p>
                </div>
            </div>
        </div>
    );
}
