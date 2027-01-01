"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { HomeLink } from "@/components/ui/home-link";
import { SERVERS, startBackend, type Backend, type Part, type Safety } from "@/lib/backend";
import { gsap, riseWords, useEntrance, useMotion } from "@/lib/motion";
import { HandsOn, PLAIN } from "./hands-on";
import { Minute } from "./minute";
import { tell } from "./say";
import { ShiftPanel, useShift } from "./shift";
import { Stage, type Seen } from "./stage";
import { Switch } from "./switch";

const Tickets = dynamic(() => import("./tickets/tickets").then((m) => m.Tickets));

// A website's machinery, to be broken: press a part and it's off, and the rest deals with
// it as well as it can. (How it works: lib/backend.ts.)

const PARTS: Part[] = [...SERVERS, "cache", "db"];
const LOOK_S = 0.2; // how often the numbers are read
const USUAL = 70;
const BUSY = 175;
const KEPT = 4;

type Line = { id: number; text: string; good: boolean };
type State = Seen & { answered: number; wait: number; old: number };

function read(b: Backend): State {
    const load = Object.fromEntries(PARTS.map((p) => [p, b.load(p)])) as Record<Part, number>;
    const { answered, old, slow: wait } = b.recent();
    return { up: { ...b.up }, trusted: { ...b.trusted }, load, breakerOpen: b.breakerOpen(), slow: b.slow(), answered, old, wait };
}

function useBackend() {
    const [b] = useState(() => startBackend());
    const visitors = useRef(USUAL);
    const [state, setState] = useState<State>(() => read(b));
    const [lines, setLines] = useState<Line[]>([]);
    useEffect(() => {
        let id = 0;
        const look = () => {
            setState(read(b));
            const heard = b.hear().map((n) => ({ id: id++, ...tell(n) }));
            heard.reverse(); // (newest first)
            if (heard.length) setLines((l) => [...heard, ...l].slice(0, KEPT));
        };
        const next = window.setInterval(look, LOOK_S * 1000);
        return () => window.clearInterval(next);
    }, [b]);
    return { b, visitors, state, lines, look: () => setState(read(b)) };
}

/** How it's doing: how many are answered, and how long they wait. */
function Health({ state }: { state: State }) {
    const { answered, wait, old } = state;
    const tone = answered > 0.985 ? "text-teal-200" : answered > 0.8 ? "text-amber-200" : "text-red-300";
    return (
        <dl className="flex gap-8">
            <div>
                <dt className="text-sm text-neutral-400">Answered</dt>
                <dd className={`font-display text-4xl font-bold tabular-nums transition-colors ${tone}`}>{Math.floor(answered * 100)}%</dd>
            </div>
            <div>
                <dt className="text-sm text-neutral-400">Slowest wait</dt>
                <dd className="font-display text-4xl font-bold tabular-nums">
                    {wait.toFixed(1)}
                    <span className="ml-1 text-lg font-medium text-neutral-400">s</span>
                </dd>
            </div>
            {old > 0.005 && (
                <div>
                    <dt className="text-sm text-neutral-400">Older copies</dt>
                    <dd className="font-display text-4xl font-bold tabular-nums text-amber-200">{Math.round(old * 100)}%</dd>
                </div>
            )}
        </dl>
    );
}

function LineOf({ line, first }: { line: Line; first: boolean }) {
    const box = useRef<HTMLLIElement>(null);
    useMotion(box, (el) => {
        gsap.from(el, { height: 0, duration: 0.35, ease: "power2.out" });
        riseWords("span", { each: 0.02 });
    });
    return (
        <li ref={box} className={`overflow-hidden border-l-2 pl-3 text-[15px] leading-snug ${line.good ? "border-teal-300/70" : "border-red-400/70"} ${first ? "text-white" : "text-neutral-500"}`}>
            <span className="block pb-2.5">{line.text}</span>
        </li>
    );
}

/** Things to try, for someone who doesn't know where to start: what's off, how busy it is, and whether the site is ready for it. */
const TRY: ({ name: string; line: string } & Setting)[] = [
    { name: "A server dies", line: "The other two take over.", off: ["s2"], visitors: USUAL, safety: { retry: true, breaker: true } },
    { name: "The database is only slow", line: "Nothing is off, and it all grinds to a halt.", off: [], slow: true, visitors: 100, safety: { retry: false, breaker: false } },
    { name: "The database dies, and the site is ready", line: "It stops asking, and shows older copies.", off: ["db"], visitors: 100, safety: { retry: true, breaker: true } },
    { name: "The database dies, and it isn't ready", line: "Everything waits for it, and the whole site freezes.", off: ["db"], visitors: 100, safety: { retry: false, breaker: false } },
    { name: "A rush of visitors, with no cache", line: "The database can't keep up on its own.", off: ["cache"], visitors: BUSY, safety: { retry: true, breaker: false } },
];
const RIGHT = { off: [], visitors: USUAL, safety: { retry: true, breaker: true } };

const SMALL = "h-10 rounded-lg border border-white/25 px-3.5 text-sm text-white transition-colors hover:border-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";
type Setting = { off: Part[]; slow?: boolean; visitors: number; safety: Safety };
type ControlsProps = { /** out of reach, while on call */ off: boolean; busy: number; safety: Safety; whole: boolean; /** the name of the one that's on */ tried: string; onTry: (t: ({ name: string } & Setting) | null) => void; onCome: (n: number) => void; onGuard: (s: Partial<Safety>) => void };

function Controls({ off, busy, safety, whole, tried, onTry, onCome, onGuard }: ControlsProps) {
    return (
        <div data-enter inert={off} className={`mt-3 space-y-5 transition-opacity ${off ? "opacity-25" : ""}`}>
            <div>
                <p className="text-sm text-neutral-400">Try this</p>
                <ul className="mt-2 space-y-1.5">
                    {TRY.map((t) => (
                        <li key={t.name}>
                            <button type="button" aria-pressed={tried === t.name} onClick={() => onTry(t)} className={`block w-full rounded-lg border px-3.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${tried === t.name ? "border-amber-200/80 bg-amber-200/10" : "border-white/20 hover:border-white/60"}`}>
                                <span className="block text-[15px] font-medium leading-snug text-white">{t.name}</span>
                                <span className="block text-[13px] leading-snug text-neutral-400">{t.line}</span>
                            </button>
                        </li>
                    ))}
                </ul>
                <button type="button" onClick={() => onTry(null)} className={`${SMALL} mt-2 w-full ${whole ? "" : "border-teal-300 bg-teal-300 font-semibold !text-neutral-950 hover:bg-teal-200"}`}>
                    Put it right
                </button>
            </div>
            <label className="block">
                <span className="flex justify-between text-sm text-neutral-400">
                    Visitors <span className="tabular-nums text-white">{busy} a second</span>
                </span>
                <input type="range" min={10} max={200} step={5} value={busy} onChange={(e) => onCome(Number(e.target.value))} className="future-range mt-1 block w-full" />
            </label>
            <div className="space-y-2.5">
                <Switch on={safety.retry} title="Try another server" line="When one doesn't answer, ask the next." onFlip={() => onGuard({ retry: !safety.retry })} />
                <Switch on={safety.breaker} title="Stop asking a dead database" line="Give up quickly, and show an older copy." onFlip={() => onGuard({ breaker: !safety.breaker })} />
            </div>
            <p className="text-[13px] leading-snug text-neutral-500">
                It&apos;s a model, working in your browser. The real one is <a href="/status" className="text-neutral-300 underline decoration-white/30 underline-offset-4 hover:text-white">fine</a>.
            </p>
        </div>
    );
}

type Tab = "machine" | "tickets";
const TABS: Record<Tab, { name: string; line: string }> = {
    machine: { name: "The machine", line: "This is how a busy website works, made small. Every dot is somebody asking for a page. Press any part to switch it off, and watch what the rest does about it." },
    tickets: { name: "Tickets go on sale", line: "It's ten o'clock, there are 540 seats, and everyone wants one. Get yours, the way BookMyShow or District would have you do it." },
};
function Head({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
    return (
        <header>
            <HomeLink className="text-sm text-neutral-300 transition-colors hover:text-teal-200" />
            <h1 data-enter="title" className="mt-4 font-display text-[clamp(2.3rem,4.4vw,3.6rem)] font-bold leading-[0.98] tracking-tight">
                Break my server
            </h1>
            <div data-enter className="mt-4 flex gap-1 rounded-xl bg-white/10 p-1">
                {(Object.keys(TABS) as Tab[]).map((t) => (
                    <button key={t} type="button" aria-pressed={tab === t} onClick={() => onTab(t)} className={`h-10 flex-1 rounded-lg px-2 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${tab === t ? "bg-white text-neutral-950" : "text-neutral-200 hover:text-white"}`}>{TABS[t].name}</button>
                ))}
            </div>
            <p data-enter className="mt-3 max-w-md text-base leading-snug text-neutral-300">{TABS[tab].line}</p>
        </header>
    );
}

/** The page: the machine, or the morning tickets go on sale. */
export function BreakIt() {
    const page = useRef<HTMLDivElement>(null);
    useEntrance(page);
    const [tab, setTab] = useState<Tab | null>(null);
    useEffect(() => void (window.location.hash === "#tickets" && setTab("tickets")), []);
    const go = (t: Tab) => {
        setTab(t);
        window.history.replaceState(null, "", t === "tickets" ? "#tickets" : window.location.pathname);
    };
    const head = <Head tab={tab ?? "machine"} onTab={go} />;
    return <div ref={page} data-in={tab ? "" : undefined} className="relative min-h-dvh overflow-x-clip bg-[#07090c] text-white">{tab === "tickets" ? <Tickets head={head} /> : <Machine head={head} />}</div>;
}

function Machine({ head }: { head: ReactNode }) {
    const { b, visitors, state, lines, look } = useBackend();
    const [busy, setBusy] = useState(USUAL);
    const [safety, setSafety] = useState<Safety>({ retry: true, breaker: true });
    const [tried, setTried] = useState("");
    const come = (n: number) => {
        visitors.current = n;
        setBusy(n);
    };
    const guard = (s: Partial<Safety>) => setSafety({ ...Object.assign(b.safety, s) });
    const set = ({ off, slow = false, visitors: n, safety: s }: Setting) => {
        b.setSlow(slow);
        PARTS.filter((p) => b.up[p] === off.includes(p)).forEach(b.flip);
        come(n);
        guard(s);
        look();
    };
    const attempt = (t: ({ name: string } & Setting) | null) => {
        set(t ?? RIGHT);
        setTried(t?.name ?? "");
    };
    const shift = useShift(b, visitors, () => attempt(null), look);
    const flip = (p: Part) => {
        if (shift.state === "on") shift.press(p);
        else {
            setTried("");
            b.flip(p);
        }
        look();
    };
    return (
        <div className="relative">
            <div aria-hidden className="pointer-events-none absolute inset-0 transition-opacity duration-700" style={{ opacity: Math.min(1, (1 - state.answered) * 1.6), background: "radial-gradient(ellipse at 70% 40%, rgba(185,28,28,0.28), transparent 65%)" }} />
            <div className="relative mx-auto grid max-w-[1500px] gap-x-10 px-5 pb-12 pt-6 md:px-8 lg:min-h-dvh lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:pt-9">
                {head}
                <div data-enter className="mt-6 flex flex-col gap-5 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:h-[max(640px,calc(100dvh-4rem))]">
                    <div className="h-[116vw] max-h-[560px] min-h-0 lg:h-auto lg:max-h-none lg:flex-1">
                        <Stage b={b} visitors={visitors} seen={state} onFlip={flip} />
                    </div>
                    {shift.state === "off" ? <HandsOn b={b} visitors={visitors} usual={busy} onTurn={() => {
                        setTried("");
                        look();
                    }} onCall={shift.start} /> : <ShiftPanel shift={shift} button={PLAIN} />}
                    <Minute b={b} />
                </div>
                <div data-enter className="mt-6">
                    <Health state={state} />
                    <ul role="log" aria-label="What's happening" className="mt-4 min-h-[8.5rem]">
                        {lines.length ? lines.map((l, i) => <LineOf key={l.id} line={l} first={!i} />) : <li className="border-l-2 border-teal-300/70 pl-3 text-[15px] leading-snug text-neutral-300">Everything&apos;s on, and everyone&apos;s being answered.</li>}
                    </ul>
                </div>
                <Controls off={shift.state === "on"} busy={busy} safety={safety} whole={PARTS.every((p) => state.up[p]) && !state.slow} tried={tried} onTry={attempt} onCome={(n) => {
                    setTried("");
                    come(n);
                }} onGuard={(s) => {
                    setTried("");
                    guard(s);
                }} />
            </div>
        </div>
    );
}
