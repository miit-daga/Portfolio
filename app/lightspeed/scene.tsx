"use client";
import { useEffect, useRef, useState } from "react";
import { onBeat } from "@/lib/calm";
import { along, hasArrived, kmAt, type Mail, type Places } from "@/lib/light-mail";
import { SIGHTS, aside, isTall, pointAt, turning } from "./curve";

// The way out from the Earth, with every message on it where it really is: a point of
// light, its trail behind it (amber if it's yours). Drawn 30 times a second; at every
// frame for a message's first minute, while it's moving fast enough to see.

const FAST_MS = 60_000;
const RIPPLE_MS = 2600;

export type SceneProps = {
    places: Places;
    mail: Mail[];
    /** Ids of the visitor's own */
    mine: Set<string>;
    /** The one being followed, if any */
    follow: string | null;
    clock: () => number;
};

/** A small, steady offset for each message, so those together don't sit on one point. */
const lane = (id: string) => ((parseInt(id.slice(0, 4), 16) || 0) % 100) / 50 - 1;

function drawLine(g: CanvasRenderingContext2D, w: number, h: number, tall: boolean) {
    for (let i = 0; i < 120; i++) {
        const [a, b] = [pointAt(i / 120, tall), pointAt((i + 0.55) / 120, tall)];
        g.strokeStyle = `rgba(148,163,184,${(0.42 - 0.26 * (i / 120)).toFixed(3)})`;
        g.beginPath();
        g.moveTo((a[0] * w) / 100, (a[1] * h) / 100);
        g.lineTo((b[0] * w) / 100, (b[1] * h) / 100);
        g.stroke();
    }
}

type Drawn = { w: number; h: number; tall: boolean; places: Places; voyager: number; now: number };

function drawMail(g: CanvasRenderingContext2D, m: Mail, own: boolean, followed: boolean, s: Drawn) {
    const u = along(kmAt(m, s.now), s.voyager);
    const [rgb, r] = [own ? "251,191,36" : "153,246,228", (own ? 3.4 : 2.3) * (1.15 - 0.45 * u)];
    const end = along(s.places[m.to], s.voyager);
    const place = (at: number): [number, number] => {
        const [x, y] = pointAt(Math.max(0, at), s.tall);
        const [tx, ty] = turning(m.to, at / end, s.tall);
        const off = lane(m.id) * 9 * Math.min(1, at * 9);
        return [(x * s.w) / 100 + off * 0.5 + tx, (y * s.h) / 100 + off + ty];
    };
    const since = s.now - m.at;
    const long = 0.018 + 0.075 * Math.exp(-since / 9000);
    for (let i = 0; i < 14; i++) {
        const [a, b] = [place(u - (long * i) / 14), place(u - (long * (i + 1)) / 14)];
        g.strokeStyle = `rgba(${rgb},${(0.6 * (1 - i / 14) ** 2).toFixed(3)})`;
        g.lineWidth = r * (1 - i / 18);
        g.beginPath();
        g.moveTo(...a);
        g.lineTo(...b);
        g.stroke();
    }
    const [x, y] = place(u);
    const glow = g.createRadialGradient(x, y, 0, x, y, r * (followed ? 9 : 6));
    glow.addColorStop(0, `rgba(${rgb},0.85)`);
    glow.addColorStop(0.25, `rgba(${rgb},0.28)`);
    glow.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = glow;
    g.fillRect(x - r * 9, y - r * 9, r * 18, r * 18);
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(x, y, r * 0.62, 0, 7);
    g.fill();
}

/** One just arrived: a ring opening out from where it went. */
function drawArrival(g: CanvasRenderingContext2D, m: Mail, s: Drawn) {
    const t = (s.now - m.arrives) / RIPPLE_MS;
    const [x, y] = pointAt(along(s.places[m.to], s.voyager), s.tall);
    const [tx, ty] = turning(m.to, 1, s.tall);
    for (const late of [0, 0.22]) {
        const k = Math.max(0, t - late) / (1 - late);
        g.strokeStyle = `rgba(253,230,138,${(0.8 * (1 - k) ** 1.6).toFixed(3)})`;
        g.lineWidth = 2;
        g.beginPath();
        g.arc((x * s.w) / 100 + tx, (y * s.h) / 100 + ty, 8 + 92 * (1 - (1 - k) ** 3), 0, 7);
        g.stroke();
    }
}

function useDrawing(props: SceneProps) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const latest = useRef(props);
    latest.current = props;
    useEffect(() => {
        const cv = canvas.current;
        const g = cv?.getContext("2d");
        if (!cv || !g) return;
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const step = () => {
            const { places, mail, mine, follow, clock } = latest.current;
            const k = Math.min(window.devicePixelRatio || 1, 2);
            const [w, h] = [cv.clientWidth, cv.clientHeight];
            if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) Object.assign(cv, { width: Math.round(w * k), height: Math.round(h * k) });
            const s: Drawn = { w, h, tall: isTall(w, h), places, voyager: places.voyager, now: clock() };
            g.setTransform(k, 0, 0, k, 0, 0);
            g.clearRect(0, 0, w, h);
            g.lineCap = "round";
            g.lineWidth = 1.2;
            drawLine(g, w, h, s.tall);
            for (const m of mail) {
                if (!hasArrived(m, s.now)) drawMail(g, m, mine.has(m.id), m.id === follow, s);
                else if (!still && s.now - m.arrives < RIPPLE_MS) drawArrival(g, m, s);
            }
        };
        step();
        if (still) {
            const id = window.setInterval(step, 1000);
            return () => window.clearInterval(id);
        }
        const fast = () => latest.current.mail.some((m) => latest.current.clock() - m.at < FAST_MS);
        return onBeat(step, fast);
    }, []);
    return canvas;
}

export function Scene(props: SceneProps) {
    const canvas = useDrawing(props);
    const box = useRef<HTMLDivElement>(null);
    const [tall, setTall] = useState(false);
    useEffect(() => {
        const look = () => box.current && setTall(isTall(box.current.clientWidth, box.current.clientHeight));
        look();
        window.addEventListener("resize", look);
        return () => window.removeEventListener("resize", look);
    }, []);
    return (
        <div ref={box} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            {SIGHTS.map(({ id, label, size, off = 0, name, tall: narrow }) => {
                const [x, y] = pointAt(along(props.places[id], props.places.voyager), tall);
                const px = size * (tall ? 0.62 : 1);
                const [ax, ay] = aside(off, tall);
                const side = tall ? narrow : name;
                return (
                    <div key={id} className="absolute" style={{ left: `calc(${x}% + ${ax}px)`, top: `calc(${y}% + ${ay}px)` }}>
                        {size > 0 ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={`/lightspeed/${id}.webp`} alt="" className="absolute max-w-none -translate-x-1/2 -translate-y-1/2" style={{ width: px }} />
                        ) : (
                            <Far star={id === "proxima"} />
                        )}
                        <span
                            className={`absolute whitespace-nowrap text-[13px] text-neutral-300 [text-shadow:0_0_6px_#000,0_0_12px_#000] ${side === "left" || side === "right" ? "-translate-y-1/2" : id === "proxima" ? "right-[-10px]" : "-translate-x-1/2"}`}
                            style={nameAt(px, id === "saturn", side)}
                        >
                            {label}
                        </span>
                    </div>
                );
            })}
            <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
            {/* (over the line, which comes from behind it) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/lightspeed/earth.webp" alt="" className={`absolute max-w-none -translate-x-1/2 -translate-y-1/2 ${tall ? "left-[8vw] top-[107%] w-[72vw]" : "left-[5vw] top-[97%] w-[min(38vw,62vh)]"}`} />
        </div>
    );
}

/** Where a name goes: clear of what it names, on the side it's given. (Saturn's rings reach out, not up.) */
function nameAt(px: number, ringed: boolean, side: "above" | "below" | "left" | "right"): React.CSSProperties {
    const clear = (ringed && side !== "left" && side !== "right" ? px * 0.32 : px / 2) + 8;
    return { [{ above: "bottom", below: "top", left: "right", right: "left" }[side]]: clear };
}

/** The two too far to see as more than a point: Voyager 1, and the red star. */
function Far({ star }: { star: boolean }) {
    return star ? (
        <span className="absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: "radial-gradient(closest-side, #fff 3%, #ffd2b0 7%, rgba(255,110,60,0.55) 13%, rgba(255,80,40,0.16) 38%, transparent)" }} />
    ) : (
        <span className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-100 shadow-[0_0_8px_2px_rgba(253,230,138,0.6)]" />
    );
}
