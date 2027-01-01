"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AU_KM, MAIL_ID, PROXIMA_KM, hasArrived, type Destination, type Mail, type Places } from "@/lib/light-mail";
import { gsap, useEntrance, useMotion } from "@/lib/motion";
import { Arrivals } from "./arrivals";
import { Composer } from "./composer";
import { Scene } from "./scene";
import { Tracker } from "./tracker";
import { useInbox } from "./use-inbox";

// The slowest inbox: the scene, and over it either the form or the message being followed.

// (about where things are, until the server says)
const ABOUT: Places = { moon: 384_400, mercury: 1.2 * AU_KM, venus: 0.8 * AU_KM, mars: AU_KM, jupiter: 4.7 * AU_KM, saturn: 9.4 * AU_KM, uranus: 19 * AU_KM, neptune: 30 * AU_KM, pluto: 36 * AU_KM, voyager: 173 * AU_KM, proxima: PROXIMA_KM };

function useLinked() {
    const [linked, setLinked] = useState<string | null>(null);
    useEffect(() => {
        const m = new URLSearchParams(window.location.search).get("m");
        if (m && MAIL_ID.test(m)) setLinked(m);
    }, []);
    return linked;
}

export function LightMail() {
    const linked = useLinked();
    const { box, all, mine, down, clock, send } = useInbox(linked);
    const [follow, setFollow] = useState<string | null>(null);
    const [to, setTo] = useState<Destination>("moon");
    const [, tick] = useState(0);
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    const own = useMemo(() => new Set(mine.map((m) => m.id)), [mine]);
    const places = box?.places ?? ABOUT;

    // opened by a link, or with one still on its way: follow it
    useEffect(() => {
        const going = mine.find((m) => !hasArrived(m, clock()));
        setFollow((f) => f ?? linked ?? going?.id ?? null);
    }, [linked, mine, clock]);

    const out = all.some((m) => !hasArrived(m, clock()));
    const followed: Mail | undefined = all.find((m) => m.id === follow);
    const again = () => {
        setFollow("");
        if (linked) window.history.replaceState(null, "", "/lightspeed");
    };

    return (
        <>
            <div ref={page} className="relative overflow-hidden lg:h-[max(100dvh,820px)]">
                <div className="absolute inset-0 bg-[url(/arcade/sky.webp)] bg-[length:max(230vw,2600px)_auto] bg-[position:38%_52%] opacity-70" aria-hidden />
                <header className="relative z-10 max-w-[34rem] px-5 pt-7 md:px-8 lg:absolute lg:left-0 lg:top-0 lg:pt-9">
                    <a href="/" className="text-sm text-neutral-300 transition-colors hover:text-teal-200">
                        ← Miit Daga
                    </a>
                    <h1 data-enter="title" className="mt-4 font-display text-[clamp(2.3rem,5vw,4rem)] font-bold leading-[0.98] tracking-tight">The slowest inbox</h1>
                    <p data-enter className="mt-3 max-w-md text-base leading-snug text-neutral-200 lg:text-lg">Send a message to the Moon, a planet or the nearest star. It goes at the speed of light, for real, and nobody can read it until it gets there.</p>
                    <p data-enter className="mt-2 max-w-md text-[15px] leading-snug text-neutral-400">{box && !out ? "Nothing is out there yet. Yours would be the first light on the line." : "Every moving light is someone's message. Yours are amber."}</p>
                </header>
                <div className="relative h-[max(56dvh,450px)] lg:absolute lg:inset-0 lg:h-auto">
                    <Scene places={places} mail={all} mine={own} follow={follow} aim={followed ? null : to} clock={clock} />
                </div>
                <div data-enter className="relative z-10 mx-5 mb-8 rounded-2xl border border-white/10 bg-neutral-950/90 p-5 lg:absolute lg:bottom-9 lg:right-9 lg:m-0 lg:w-[384px]">
                    {followed ? (
                        <Panel key={followed.id}>
                            <Tracker mail={followed} own={own.has(followed.id)} places={places} clock={clock} onAgain={again} onThere={() => tick((n) => n + 1)} />
                        </Panel>
                    ) : (
                        <Panel>
                            <Trouble lost={!!follow && !!box} down={down && !box} />
                            <Composer places={places} send={send} to={to} onTo={setTo} onSent={(m) => setFollow(m.id)} />
                        </Panel>
                    )}
                </div>
            </div>
            <Arrivals all={all} now={clock()} known={!!box} />
        </>
    );
}

/** What's over the scene, its parts coming in one after another when it changes. */
function Panel({ children }: { children: React.ReactNode }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, (el) => void gsap.from(el.querySelectorAll(":scope > * > *"), { y: 14, opacity: 0, duration: 0.45, ease: "power2.out", stagger: 0.05, clearProps: "transform,opacity" }));
    return <div ref={box}>{children}</div>;
}

/** What's wrong, if anything: a link's message that isn't there, or no answer at all. */
function Trouble({ lost, down }: { lost: boolean; down: boolean }) {
    if (!lost && !down) return null;
    return <p className="mb-3 text-[15px] text-amber-300">{lost ? "That message can't be found: it may have been taken down." : "The dish isn't answering just now."}</p>;
}
