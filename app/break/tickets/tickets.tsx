"use client";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";
import { onBeat } from "@/lib/calm";
import { gsap, useMotion } from "@/lib/motion";
import { CROWDS, SEATS, type Sale } from "@/lib/tickets";
import { Switch } from "../switch";
import { makeHall, seatNear } from "./hall";
import { say } from "./say";
import { useSale, type Settings, type View } from "./use-sale";
import { MAIN, YourTurn } from "./you";

// Tickets going on sale: 540 seats, a crowd, and ten o'clock. (How it goes: lib/tickets.ts.)

const KEY = [["#2dd4bf", "Free"], ["#fbbf24", "Being paid for"], ["#39414c", "Sold"], ["#ffffff", "Yours"], ["#f43f5e", "Sold twice"]] as const;

function Hall({ sale, crowd, view, onSeat }: { sale: RefObject<Sale | null>; crowd: number; view: View; onSeat: (s: number) => void }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const many = useRef(crowd);
    many.current = crowd;
    useEffect(() => {
        const cv = canvas.current;
        if (!cv) return;
        const draw = makeHall(cv);
        return onBeat((now) => draw(sale.current, many.current, now));
    }, [sale]);
    const open = view.at === "on" && (view.you.where === "choosing" || view.you.where === "holding");
    const press = (e: PointerEvent<HTMLCanvasElement>) => {
        const box = e.currentTarget.getBoundingClientRect();
        const s = seatNear({ w: box.width, h: box.height }, e.clientX - box.left, e.clientY - box.top, (n) => sale.current?.seat(n) === "free");
        if (open && s !== null) onSeat(s);
    };
    return <canvas ref={canvas} role="img" aria-label="The seats, and the people waiting for them" onPointerUp={press} className={`h-full w-full ${open ? "cursor-pointer" : ""}`} />;
}

function Before({ settings, set, onStart }: { settings: Settings; set: (s: Partial<Settings>) => void; onStart: () => void }) {
    return (
        <div className="space-y-5">
            <div>
                <p className="text-sm text-neutral-400">Who&apos;s playing</p>
                <ul className="mt-2 space-y-1.5">
                    {CROWDS.map((c) => (
                        <li key={c.many}>
                            <button type="button" aria-pressed={settings.many === c.many} onClick={() => set({ many: c.many })} className={`flex w-full items-baseline justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${settings.many === c.many ? "border-teal-300 bg-teal-300/10" : "border-white/20 hover:border-white/60"}`}>
                                <span className="text-[15px] font-medium">{c.name}</span>
                                <span className="text-sm tabular-nums text-neutral-300">{say(c.many)} people</span>
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
            <div className="space-y-2.5">
                <Switch on={settings.queue} title="A waiting room" line="Lets in only as many as the site can serve." onFlip={() => set({ queue: !settings.queue })} />
                <Switch on={settings.hold} title="Keep seats while people pay" line="Nobody else can buy what you're looking at." onFlip={() => set({ hold: !settings.hold })} />
            </div>
            <button type="button" onClick={onStart} className={`${MAIN} w-full`}>Be there at ten</button>
        </div>
    );
}

function Clock({ seconds }: { seconds: number }) {
    const box = useRef<HTMLParagraphElement>(null);
    useMotion(box, (el) => void gsap.from(el, { scale: 1.12, opacity: 0.5, duration: 0.4, ease: "power2.out", transformOrigin: "left center" }), seconds);
    return (
        <>
            <p className="text-sm text-neutral-400">Tickets go on sale at 10:00</p>
            <p ref={box} role="timer" className="font-display text-6xl font-bold tabular-nums tracking-tight">9:59:{String(60 - Math.max(1, seconds)).padStart(2, "0")}</p>
            <p className="mt-2 text-[15px] leading-snug text-neutral-300">Everyone below is watching the same clock.</p>
        </>
    );
}

function Counts({ view }: { view: View }) {
    const c = view.at === "on" ? view.counts : null;
    const all: [string, number, string][] = [["Seats sold", c?.sold ?? 0, ""], ["Waiting", c?.waiting ?? 0, ""], ["Sold twice", c?.twice ?? 0, "text-rose-400"], ["Pages that failed", c?.errors ?? 0, "text-rose-400"]];
    return (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            {all.map(([name, n, bad]) => (
                <div key={name}>
                    <dt className="text-sm text-neutral-400">{name}</dt>
                    <dd className={`font-display text-2xl font-bold tabular-nums transition-colors ${n ? bad : ""}`}>{say(n)}</dd>
                </div>
            ))}
        </dl>
    );
}

export function Tickets({ head }: { head: ReactNode }) {
    const [settings, setSettings] = useState<Settings>({ many: CROWDS[1].many, queue: true, hold: true });
    const { sale, view, start, act, back } = useSale();
    return (
        <div className="relative mx-auto grid max-w-[1500px] gap-x-10 px-5 pb-12 pt-6 md:px-8 lg:min-h-dvh lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:pt-9">
            <div>
                {head}
                <section aria-label="Your turn" className="mt-6">
                    {view.at === "before" && <Before settings={settings} set={(s) => setSettings((all) => ({ ...all, ...s }))} onStart={() => start(settings)} />}
                    {view.at === "waiting" && <Clock seconds={view.seconds} />}
                    {view.at === "on" && <YourTurn view={view} act={act} onAgain={back} />}
                </section>
                <p className="mt-6 hidden text-[13px] leading-snug text-neutral-500 lg:block"><Fact /></p>
            </div>
            <div className="mt-6 flex flex-col gap-4 lg:sticky lg:top-6 lg:mt-0 lg:h-[max(640px,calc(100dvh-4rem))]">
                <div className="h-[106vw] max-h-[620px] min-h-0 lg:h-auto lg:max-h-none lg:flex-1"><Hall sale={sale} crowd={settings.many} view={view} onSeat={(s) => act((x) => x.choose(s))} /></div>
                <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-neutral-300">
                    {KEY.map(([ink, name]) => <li key={name} className="flex items-center gap-2"><span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: ink }} />{name}</li>)}
                </ul>
                <Counts view={view} />
            </div>
            <p className="mt-6 text-[13px] leading-snug text-neutral-500 lg:hidden"><Fact /></p>
        </div>
    );
}

function Fact() {
    return (
        <>
            {SEATS} seats, and a model of the people, working in your browser. For Coldplay&apos;s Mumbai shows in 2024, BookMyShow says <a href="https://news.pollstar.com/2024/09/26/bookmyshow-buckles-under-coldplay-onsale-in-india-as-13-million-try-to-secure-tickets/" target="_blank" rel="noopener noreferrer" className="text-neutral-300 underline decoration-white/30 underline-offset-4 hover:text-white">13 million people tried</a>.
        </>
    );
}
