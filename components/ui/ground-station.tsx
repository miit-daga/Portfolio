"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { subscribeIss } from "@/lib/iss";
import { farOff, KOLKATA, LOWEST, targets, towards, wind, type Look, type Target } from "@/lib/station";
import type { Station } from "./dish-scene";
import { ago, useGuestbook } from "./station-guestbook";
import { readMine, type Signature } from "@/lib/guestbook";

// The contact section's ground station: a big dish, as ISRO and NASA talk to their
// spacecraft with, turned to something that's really over Kolkata at this moment
// (lib/station.ts). Every guestbook signature is a signal in the sky above it: pick one
// and the dish swings round, the signal comes in, and it's read out. When a visitor
// sends theirs, the dish turns to their own city to hear it.

const RESTS_MS = 40_000; // on one thing, before it turns to the next
const SHOWN = 14; // how many of the newest signals are in the sky

// ---- Where the signals are in the picture ---------------------------------------

function hash(s: string, salt: number) {
    let h = 2166136261 ^ salt;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0) / 4294967296;
}
type Placed = Signature & { x: number; y: number };
/** Each has a place of its own from its id (0 to 1 across and down), clear of the dish and of the others. Oldest first, so a new one never moves them.
 *  The newest is always shown (it may be the visitor's own, just sent): close to another, if there's no room. */
function place(entries: Signature[]): Placed[] {
    const out: Placed[] = [];
    const clear = (x: number, y: number) => Math.hypot((x - 0.5) / 0.33, (y - 0.42) / 0.4) > 1;
    const free = (x: number, y: number) => clear(x, y) && out.every((o) => Math.abs(o.x - x) > 0.15 || Math.abs(o.y - y) > 0.075);
    for (const e of [...entries].reverse()) {
        const tries = Array.from({ length: 40 }, (_, k) => [0.05 + hash(e.id, 7 + k * 13) * 0.9, 0.05 + hash(e.id, 3 + k * 17) * 0.56]);
        const at = tries.find(([x, y]) => free(x, y)) ?? (e === entries[0] ? tries.find(([x, y]) => clear(x, y)) : undefined);
        if (at) out.push({ ...e, x: at[0], y: at[1] });
    }
    return out;
}

// ---- One signal ----------------------------------------------------------------

function Signal({ s, mine, open, newest, onOpen, onLeave }: { s: Placed; mine: boolean; open: boolean; newest: boolean; onOpen: () => void; onLeave: () => void }) {
    const colour = mine ? "252,211,77" : "153,246,228";
    const right = s.x > 0.6;
    return (
        <div data-signal className="absolute" style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, zIndex: open ? 40 : 10 }}>
            <button
                type="button"
                aria-label={`Signal from ${s.name}: ${s.message}`}
                aria-expanded={open}
                onClick={onOpen}
                onBlur={onLeave}
                className="group absolute -left-5 -top-5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
            >
                <span
                    className={`block h-[7px] w-[7px] rounded-full transition-transform duration-200 group-hover:scale-150 ${open ? "scale-150" : ""}`}
                    style={{ background: `radial-gradient(circle, #fff 25%, rgb(${colour}) 70%)`, boxShadow: `0 0 10px 2px rgba(${colour},0.7), 0 0 26px 5px rgba(${colour},0.22)` }}
                />
                {newest && <span aria-hidden className="absolute h-7 w-7 rounded-full border motion-reduce:hidden" style={{ borderColor: `rgba(${colour},0.45)` }} />}
            </button>
            {!open && <span className={`pointer-events-none absolute top-[-8px] whitespace-nowrap text-xs text-neutral-300 [text-shadow:0_1px_4px_#000] max-sm:hidden ${s.x > 0.88 ? (newest ? "right-5" : "right-3.5") : newest ? "left-5" : "left-3.5"}`}>{s.name}</span>}
            <AnimatePresence>
                {open && (
                    <motion.div
                        role="status"
                        className={`absolute top-4 w-max max-w-[230px] rounded-lg border bg-neutral-950 px-3.5 py-2.5 ${right ? "right-0" : "left-0"}`}
                        style={{ borderColor: `rgba(${colour},0.5)` }}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, transition: { duration: 0.1 } }}
                        transition={{ duration: 0.18 }}
                    >
                        <p className="flex items-baseline justify-between gap-4 text-xs">
                            <span className="font-medium" style={{ color: `rgb(${colour})` }}>{s.name}</span>
                            <span className="text-neutral-400">{mine ? "you" : ago(s.at)}</span>
                        </p>
                        <p className="mt-1 break-words text-sm leading-snug text-neutral-50">{s.message}</p>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// ---- The station -----------------------------------------------------------------

type Up = Target & { at: Look };
/** What's over Kolkata now, and which of them the dish is on: the visitor's pick, or each in its turn. */
function useSky(watching: boolean) {
    const iss = useRef<{ lat: number; lon: number; alt: number } | null>(null);
    const all = useMemo(() => targets(() => iss.current), []);
    const [up, setUp] = useState<Up[]>([]);
    const [on, setOn] = useState<string | null>(null);
    const picked = useRef(false);
    useEffect(() => {
        if (!watching) return;
        const look = () => {
            const now = new Date();
            setUp(
                all.flatMap((t) => {
                    const at = t.look(now);
                    return at && at.el >= LOWEST ? [{ ...t, at }] : [];
                }),
            );
        };
        look();
        const often = window.setInterval(look, 5000);
        const stop = subscribeIss(15_000, (d) => {
            iss.current = { lat: d.latitude, lon: d.longitude, alt: d.altitude };
            look();
        });
        return () => {
            window.clearInterval(often);
            stop();
        };
    }, [watching, all]);
    const current = up.find((t) => t.id === on) ?? up[0] ?? null;
    // the next one, after a while, unless the visitor has chosen
    const count = up.length;
    const id = current?.id;
    useEffect(() => {
        if (!watching || count < 2) return;
        const t = window.setTimeout(() => {
            if (!picked.current) setOn((was) => up[(up.findIndex((x) => x.id === (was ?? id)) + 1) % up.length]?.id ?? null);
        }, RESTS_MS);
        return () => window.clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [watching, count, id]);
    const pick = (to: string) => {
        picked.current = true;
        setOn(to);
    };
    return { up, current, pick, iss };
}

/** The visitor's own city, roughly, as the globe below has it, and which way it lies from Kolkata; null for one in Kolkata, or if it isn't known. */
type Home = { spot: { lat: number; lon: number }; city: string; aim: { az: number; el: number } };
async function homeOf(): Promise<Home | null> {
    const d = await fetch("/api/visitor-location").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!d || !Number.isFinite(d.lat) || !Number.isFinite(d.lon)) return null;
    const spot = { lat: Number(d.lat), lon: Number(d.lon) };
    const { az, km } = towards(KOLKATA, spot);
    return km > 60 ? { spot, city: String(d.city || "your city"), aim: { az, el: 14 } } : null;
}

/** What it's up to, or what it's pointing at: how far, and where that is in Kolkata's sky and the visitor's own. */
function Caption({ doing, current, home, there }: { doing: string | null; current: Up | null; home: Home | null; there: Look | null }) {
    if (doing || !current) return <>{doing ?? "Listening"}</>;
    return (
        <>
            Pointing at <span className="font-medium text-teal-200">{current.name}</span>, {farOff(current.at.km)} away
            <span className="block text-[13px] text-neutral-400">
                {Math.round(current.at.el)}° up in Kolkata&apos;s {wind(current.at.az)} right now
            </span>
            {home && there && (
                <span className="block text-[13px] text-neutral-300">
                    {there.el > 0 ? `Over ${home.city} too, ${Math.max(1, Math.round(there.el))}° up in the ${wind(there.az)}` : `Below the horizon in ${home.city}`}
                </span>
            )}
        </>
    );
}

export function GroundStation() {
    const reduce = !!useReducedMotion();
    const box = useRef<HTMLDivElement>(null);
    const slot = useRef<HTMLDivElement>(null); // the live picture's place
    const station = useRef<Station | null>(null);
    const [ready, setReady] = useState(false);
    const [losses, setLosses] = useState(0);
    const inView = useInView(box, { margin: "120px" });
    // built a screen or so before it's reached, and kept until it's well behind
    const close = useInView(box, { margin: "1100px" });
    const { up, current, pick, iss } = useSky(inView);
    const [home, setHome] = useState<Home | null>(null);
    const asked = useRef(false);
    useEffect(() => {
        if (!inView || asked.current) return;
        asked.current = true;
        void homeOf().then(setHome);
    }, [inView]);
    // the same thing, as the visitor's own city has it now
    const theirs = useMemo(() => (home ? targets(() => iss.current, home.spot) : []), [home, iss]);
    const there = (current && theirs.find((t) => t.id === current.id)?.look(new Date())) ?? null;
    const book = useGuestbook();
    const signals = useMemo(() => place(book.entries.slice(0, SHOWN)), [book.entries]);
    const [open, setOpen] = useState<string | null>(null); // whose signal is read out
    const [hearing, setHearing] = useState<string | null>(null); // what it's doing instead of tracking
    // (read again whenever the signatures change: one of them may be the visitor's own, just sent)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const mine = useMemo(() => readMine(), [book.entries]);

    // its code, as soon as the page has a moment (this comes in with Projects)
    useEffect(() => {
        const id = window.setTimeout(() => void import("./dish-scene").catch(() => {}), 300);
        return () => window.clearTimeout(id);
    }, []);

    // the picture, while it's near the screen
    useEffect(() => {
        if (!close || !slot.current || !box.current) return;
        // (a canvas of its own each time: one that has been given up can't be drawn on again)
        const canvas = document.createElement("canvas");
        canvas.className = "h-full w-full";
        slot.current.append(canvas);
        const lost = () => setLosses((n) => Math.min(3, n + 1)); // the graphics card has let go of it: built again, a few times at most
        let gone = false;
        let undo: (() => void) | undefined;
        import("./dish-scene")
            .then(({ buildStation }) => {
                if (gone || !box.current) return;
                const el = box.current;
                const s = buildStation(canvas, reduce, () => !gone && setReady(true));
                canvas.addEventListener("webglcontextlost", lost);
                const size = () => s.resize(el.clientWidth, el.clientHeight);
                size();
                const ro = new ResizeObserver(size);
                ro.observe(el);
                station.current = s;
                undo = () => {
                    canvas.removeEventListener("webglcontextlost", lost);
                    ro.disconnect();
                    s.dispose();
                    station.current = null;
                    setReady(false);
                };
            })
            .catch(() => {}); // (no WebGL: the signals and the words are there without it)
        return () => {
            gone = true;
            undo?.();
            canvas.remove();
        };
    }, [close, reduce, losses]);

    // "Send a message" (mail-courier.tsx): it goes out from here
    const [sending, setSending] = useState(false);
    useEffect(() => {
        let id = 0;
        const send = () => {
            station.current?.send();
            setSending(true);
            window.clearTimeout(id);
            id = window.setTimeout(() => setSending(false), 2600);
        };
        window.addEventListener("station-send", send);
        return () => {
            window.clearTimeout(id);
            window.removeEventListener("station-send", send);
        };
    }, []);

    // the dish on what it's tracking, when it isn't hearing somebody
    const [az, el] = current ? [current.at.az, current.at.el] : [205, 40];
    useEffect(() => {
        if (ready && !hearing) station.current?.aim({ az, el });
    }, [ready, hearing, az, el]);

    // Which listening is the current one: a signal arriving for an earlier one isn't read out
    const turn = useRef(0);
    const hear = (s: Placed) => {
        const ours = ++turn.current;
        const read = () => ours === turn.current && setOpen(s.id);
        setHearing(readMine().includes(s.id) ? "you" : s.name);
        const it = station.current;
        if (!it) {
            read();
            return ours;
        }
        setOpen(null);
        const { at, aim } = it.spot(s.x, s.y);
        it.aim(aim, () => it.signal(at, read));
        return ours;
    };
    const quiet = useCallback(() => {
        turn.current++;
        setOpen(null);
        setHearing(null);
    }, []);

    // one just sent: it's heard from the sender's own city first
    const fresh = book.fresh;
    useEffect(() => {
        const s = fresh && signals.find((x) => x.id === fresh);
        if (!s) return;
        let gone = false;
        let ours = ++turn.current;
        const it = station.current;
        if (it && home) {
            setHearing(home.city);
            it.aim(home.aim, () => it.signal(home.aim, () => !gone && ours === turn.current && (ours = hear(s))));
        } else ours = hear(s);
        // (unless the visitor has picked another meanwhile)
        const id = window.setTimeout(() => ours === turn.current && quiet(), 14_000);
        return () => {
            gone = true;
            window.clearTimeout(id);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fresh]);

    // a tap elsewhere, or Escape, and it goes back to its tracking
    useEffect(() => {
        if (!hearing) return;
        const away = (e: PointerEvent) => !(e.target as Element).closest?.("[data-signal]") && quiet();
        const key = (e: KeyboardEvent) => e.key === "Escape" && quiet();
        window.addEventListener("pointerdown", away);
        window.addEventListener("keydown", key);
        return () => {
            window.removeEventListener("pointerdown", away);
            window.removeEventListener("keydown", key);
        };
    }, [hearing, quiet]);

    const next = () => {
        quiet();
        if (up.length > 1 && current) pick(up[(up.findIndex((t) => t.id === current.id) + 1) % up.length].id);
    };

    let doing: string | null = hearing && (open ? `Heard from ${hearing}` : `Turning to ${hearing}…`);
    if (sending) doing = "Sending your message…";

    return (
        <div className="flex w-full flex-col items-center">
            <div ref={box} data-ground-station data-ready={ready || undefined} data-sky-avoid className="relative [container-type:inline-size] h-[330px] w-full max-w-[600px] sm:h-[420px]">
                {/* the same view, as a picture: there at once, until the real one takes over */}
                {/* eslint-disable-next-line @next/next/no-img-element -- already its exact size */}
                <img src="/globe/ground-station.webp" alt="" aria-hidden draggable={false} loading="lazy" className={`pointer-events-none absolute left-1/2 top-1/2 h-[min(100%,84.75cqw)] w-auto max-w-none -translate-x-1/2 -translate-y-1/2 transition-opacity duration-500 [mask-image:linear-gradient(180deg,transparent,#000_7%,#000_84%,transparent)] ${ready ? "opacity-0 delay-300" : "opacity-100"}`} />
                <div ref={slot} className={`absolute inset-0 h-full w-full transition-opacity duration-300 [mask-image:linear-gradient(180deg,transparent,#000_7%,#000_84%,transparent)] ${ready ? "opacity-100" : "opacity-0"}`} role="img" aria-label="A ground station at night: a large white dish antenna under floodlights" />
                {/* the dish itself: a press turns it to the next thing overhead */}
                <button type="button" data-station-dish onClick={next} aria-label="Turn the dish to the next thing overhead" className="absolute left-[27%] top-[14%] h-[66%] w-[46%] cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-teal-300" />
                {signals.map((s, i) => (
                    <Signal key={s.id} s={s} mine={mine.includes(s.id)} open={open === s.id} newest={i === signals.length - 1} onOpen={() => (open === s.id ? quiet() : hear(s))} onLeave={() => open === s.id && quiet()} />
                ))}
            </div>
            <div data-sky-avoid className="mt-1 text-center">
                {/* (as tall whatever it says, so nothing below it moves as it changes) */}
                <p className={`text-sm text-neutral-200 ${home ? "min-h-[62px]" : "min-h-[42px]"}`} aria-live="polite">
                    <Caption doing={doing} current={current} home={home} there={there} />
                </p>
                {up.length > 1 && (
                    <div className="mt-2.5 flex flex-wrap justify-center gap-1.5" role="group" aria-label="Turn the dish to">
                        {up.map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                aria-pressed={!hearing && t.id === current?.id}
                                onClick={() => (quiet(), pick(t.id))}
                                className={`min-h-[34px] rounded-full border px-3.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 ${!hearing && t.id === current?.id ? "border-teal-300/70 bg-teal-950 text-teal-100" : "border-white/15 bg-neutral-950 text-neutral-300 hover:border-white/40 hover:text-white"}`}
                            >
                                {t.name.replace(/^the /, "")}
                            </button>
                        ))}
                    </div>
                )}
                {signals.length > 0 && <p className="mt-3 text-[13px] text-neutral-400">The lights in the sky are messages from visitors. Press one and the dish turns to hear it.</p>}
            </div>
        </div>
    );
}
