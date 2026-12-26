"use client";
import { useEffect, useRef, useState } from "react";
import { onBeat } from "@/lib/calm";
import { LIGHT_KM_S, NAMES, between, hasArrived, kmAt, lasting, type Mail, type Places } from "@/lib/light-mail";
import { riseWords, useMotion } from "@/lib/motion";

// One message, followed: how far it has gone, counting up at the speed of light, what
// it has passed, what's next, and when it's there.

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** "at 5:12 pm", "tomorrow at 5:12 pm", or "on 14 March 2031". */
function when(at: number, now: number) {
    const time = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).format(at);
    const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
    if (days === 0) return `at ${time}`;
    if (days === 1) return `tomorrow at ${time}`;
    return `on ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(at)}`;
}

function onItsWay(m: Mail, places: Places, now: number) {
    const { passed, next } = between(kmAt(m, now), places, m.to);
    const behind = passed ? `Past ${NAMES[passed]}. ` : "";
    const ahead = next && next.id !== m.to ? `${NAMES[next.id].replace(/^the /, "The ")} in ${lasting(next.ms)}.` : "Nothing but empty space from here.";
    return behind + ahead;
}

/** The numbers, written straight into the page as they change (thirty times a second is no work for React). */
function useCount(m: Mail, clock: () => number, onThere: () => void) {
    const km = useRef<HTMLSpanElement>(null);
    const bar = useRef<HTMLDivElement>(null);
    const [there, setThere] = useState(() => hasArrived(m, clock()));
    const [now, setNow] = useState(() => clock());
    const done = useRef(onThere);
    done.current = onThere;
    useEffect(() => {
        let told = hasArrived(m, clock());
        let second = 0;
        setThere(told);
        const step = () => {
            const t = clock();
            if (km.current) km.current.textContent = whole.format(kmAt(m, t));
            if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, (t - m.at) / (m.arrives - m.at))})`;
            if (Math.floor(t / 1000) !== second) {
                second = Math.floor(t / 1000);
                setNow(t);
            }
            if (!told && hasArrived(m, t)) {
                told = true;
                setThere(true);
                done.current();
            }
        };
        step();
        return onBeat(step);
    }, [m, clock]);
    return { km, bar, there, now };
}

/** Its words, one after another as it's opened. */
function Opened({ text }: { text: string }) {
    const box = useRef<HTMLQuoteElement>(null);
    useMotion(box, (el) => void riseWords(el, { each: 0.06, delay: 0.2 }));
    return (
        <blockquote ref={box} className="mt-4 border-l-2 border-amber-300/70 pl-3 text-base leading-snug text-white [overflow-wrap:anywhere]">
            {text}
        </blockquote>
    );
}

export function Tracker({ mail, own, places, clock, onAgain, onThere }: { mail: Mail; own: boolean; places: Places; clock: () => number; onAgain: () => void; onThere: () => void }) {
    const { km, bar, there, now } = useCount(mail, clock, onThere);
    const [copied, setCopied] = useState(false);
    const place = NAMES[mail.to];
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/lightspeed?m=${mail.id}`);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            /* the address can still be copied by hand */
        }
    };
    const whose = own ? "Your message" : `A message from ${mail.name}`;
    return (
        <div>
            <h2 className="text-lg font-semibold text-white">{there ? `${whose} reached ${place}` : `${whose} is on its way to ${place}`}</h2>
            <p className="mt-4 font-display text-[clamp(1.9rem,2.9vw,2.6rem)] font-bold leading-none tracking-tight text-white tabular-nums">
                <span ref={km}>0</span> <span className="text-xl font-medium text-neutral-400">km</span>
            </p>
            <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10">
                <div ref={bar} className={`h-full origin-left rounded-full ${own ? "bg-amber-300" : "bg-teal-300"}`} style={{ transform: "scaleX(0)" }} />
            </div>
            <p className="mt-3 min-h-[2.6em] text-[15px] leading-snug text-neutral-300">
                {there ? `It took ${lasting(mail.arrives - mail.at)}, at ${whole.format(LIGHT_KM_S)} km a second. Nothing goes faster.` : onItsWay(mail, places, now)}
                {!there && (
                    <span className="block text-neutral-400">
                        It&apos;s there {when(mail.arrives, now)}, in {lasting(mail.arrives - now)}. It&apos;s aimed at where {place} will be by then.
                    </span>
                )}
            </p>
            {mail.text ? (
                <Opened key={String(there)} text={mail.text} />
            ) : (
                <p className="mt-4 text-[15px] text-neutral-400">{there ? "Opening it." : "It can't be read until then. Not even by asking nicely."}</p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" onClick={copy} className="h-10 rounded-lg border border-white/20 bg-black/50 px-4 text-sm text-white transition-colors hover:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-200">
                    {copied ? "Copied" : there ? "Copy its link" : "Copy a link to follow it"}
                </button>
                <button type="button" onClick={onAgain} className="h-10 rounded-lg px-4 text-sm text-teal-200 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-200">
                    {own ? "Send another" : "Send one yourself"}
                </button>
            </div>
        </div>
    );
}
