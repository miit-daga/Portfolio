"use client";
import { useEffect, useRef, useState } from "react";
import { onBeat } from "@/lib/calm";
import { hasArrived, kmAt, type Destination, type Mail, type Places } from "@/lib/light-mail";
import { gsap, isCalm, useMotion } from "@/lib/motion";
import { EARTH, SIGHTS, aside, isTall, pointAt, progress, spotOf, turning, wayTo } from "./curve";

// The ways from the Earth, with every message on them where it really is: a point of
// light, its trail behind it (amber if it's yours). Drawn 30 times a second; at every
// frame for a message's first minute, while it's moving fast enough to see. The ways draw
// themselves out when the page opens, and one lights up as somewhere on it is chosen.

const FAST_MS = 60_000;
const RIPPLE_MS = 2600;

export type SceneProps = {
    places: Places;
    mail: Mail[];
    /** Ids of the visitor's own */
    mine: Set<string>;
    /** The one being followed, if any */
    follow: string | null;
    /** Where the one being written would go */
    aim: Destination | null;
    clock: () => number;
};

/** A small, steady offset for each message, so those together don't sit on one point. */
const lane = (id: string) => ((parseInt(id.slice(0, 4), 16) || 0) % 100) / 50 - 1;

function drawLine(g: CanvasRenderingContext2D, way: "in" | "out", { w, h, tall, film }: Drawn) {
    const many = way === "in" ? 40 : 100;
    for (let i = 0; i < many * film.out; i++) {
        const [a, b] = [pointAt(way, i / many, tall), pointAt(way, (i + 0.55) / many, tall)];
        g.strokeStyle = `rgba(148,163,184,${(0.42 - 0.26 * (i / many)).toFixed(3)})`;
        g.beginPath();
        g.moveTo((a[0] * w) / 100, (a[1] * h) / 100);
        g.lineTo((b[0] * w) / 100, (b[1] * h) / 100);
        g.stroke();
    }
}

/** What GSAP moves: how much of the ways is drawn; and the lit one, how far along it is lit, how brightly, and to where. */
type Film = { out: number; along: number; lit: number; to: Destination };
type Drawn = { w: number; h: number; tall: boolean; places: Places; now: number; film: Film };

/** The point `at` of the way along the way to somewhere, `off` pixels to the side. */
function placeOn(to: Destination, at: number, s: Drawn, off = 0): [number, number] {
    const [x, y] = pointAt(wayTo(to), Math.max(0, at), s.tall);
    const [tx, ty] = turning(to, at / spotOf(to, s.places), s.tall);
    return [(x * s.w) / 100 + off * 0.5 + tx, (y * s.h) / 100 + off + ty];
}

/** The way to where the message would go, lit as far as the light has come. */
function drawRoute(g: CanvasRenderingContext2D, s: Drawn) {
    const { to, along, lit } = s.film;
    if (lit < 0.01) return;
    const end = spotOf(to, s.places) * along;
    g.lineWidth = 2.2;
    for (let i = 0; i < 60; i++) {
        g.strokeStyle = `rgba(251,191,36,${(lit * (0.35 + 0.65 * (i / 60) ** 2)).toFixed(3)})`;
        g.beginPath();
        g.moveTo(...placeOn(to, (end * i) / 60, s));
        g.lineTo(...placeOn(to, (end * (i + 1)) / 60, s));
        g.stroke();
    }
}

function drawMail(g: CanvasRenderingContext2D, m: Mail, own: boolean, followed: boolean, s: Drawn) {
    const u = progress(m.to, kmAt(m, s.now), s.places);
    if (u > s.film.out) return; // (its way isn't drawn that far yet)
    const [rgb, r] = [own ? "251,191,36" : "153,246,228", (own ? 3.4 : 2.3) * (1.15 - 0.45 * u)];
    const place = (at: number) => placeOn(m.to, at, s, lane(m.id) * 9 * Math.min(1, at * 9));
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
    const [x, y] = placeOn(m.to, spotOf(m.to, s.places), s);
    for (const late of [0, 0.22]) {
        const k = Math.max(0, t - late) / (1 - late);
        g.strokeStyle = `rgba(253,230,138,${(0.8 * (1 - k) ** 1.6).toFixed(3)})`;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, 8 + 92 * (1 - (1 - k) ** 3), 0, 7);
        g.stroke();
    }
}

function useDrawing(props: SceneProps, film: Film) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const latest = useRef(props);
    latest.current = props;
    useEffect(() => {
        const cv = canvas.current;
        const g = cv?.getContext("2d");
        if (!cv || !g) return;
        const still = isCalm();
        if (still) film.out = 1;
        const step = () => {
            const { places, mail, mine, follow, clock } = latest.current;
            const k = Math.min(window.devicePixelRatio || 1, 2);
            const [w, h] = [cv.clientWidth, cv.clientHeight];
            if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) Object.assign(cv, { width: Math.round(w * k), height: Math.round(h * k) });
            const s: Drawn = { w, h, tall: isTall(w, h), places, now: clock(), film };
            g.setTransform(k, 0, 0, k, 0, 0);
            g.clearRect(0, 0, w, h);
            g.lineCap = "round";
            g.lineWidth = 1.2;
            drawLine(g, "in", s);
            drawLine(g, "out", s);
            drawRoute(g, s);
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
        const fast = () => gsap.isTweening(film) || latest.current.mail.some((m) => latest.current.clock() - m.at < FAST_MS);
        return onBeat(step, fast);
    }, [film]);
    return canvas;
}

/** The scene's movements: how it opens, the way that's lit, and what a message's going and coming do. */
function useFilm({ aim, follow, mail, clock }: SceneProps, box: React.RefObject<HTMLDivElement | null>) {
    const [film] = useState<Film>(() => ({ out: 0, along: 0, lit: 0, to: "moon" }));
    useMotion(box, () => {
        // the Earth comes up, the light goes out from it both ways, and each place lights up as it's reached
        gsap.timeline()
            .set(box.current, { autoAlpha: 1 })
            .from("[data-earth]", { yPercent: 14, opacity: 0, duration: 1.3, ease: "power3.out" })
            .fromTo(film, { out: 0 }, { out: 1, duration: 2, ease: "power1.inOut" }, 0.35)
            .from("[data-sight]", { scale: 0, opacity: 0, duration: 0.8, ease: "back.out(1.8)", stagger: (i, el: HTMLElement) => 0.5 + Number(el.dataset.far) * 1.5 }, 0.2);
    });
    const sent = mail.find((m) => m.id === follow);
    const going = sent && !hasArrived(sent, clock()) ? sent.to : null;
    const to = aim ?? going;
    // (chosen, a way stays lit; sent along, it flares and goes out)
    useMotion(box, () => {
        if (!to) return void gsap.to(film, { lit: 0, duration: 0.5 });
        film.to = to;
        gsap.fromTo(film, { along: 0, lit: aim ? 0.75 : 1 }, { along: 1, duration: aim ? 0.8 : 1.1, ease: "power2.inOut", delay: film.out < 1 ? 2.2 : 0 });
        if (!aim) gsap.to(film, { lit: 0, duration: 1.8, delay: 1 });
        gsap.fromTo(`[data-sight="${to}"] > div`, { scale: 1 }, { scale: aim ? 1.22 : 1.45, duration: aim ? 0.5 : 0.28, delay: aim ? 0.45 : 0.9, ease: aim ? "back.out(2.5)" : "power2.out", yoyo: !aim, repeat: aim ? 0 : 1 });
    }, `${to}${aim ? "?" : "!"}`);
    return film;
}

export function Scene(props: SceneProps) {
    const box = useRef<HTMLDivElement>(null);
    const canvas = useDrawing(props, useFilm(props, box));
    const [tall, setTall] = useState(false);
    useEffect(() => {
        const look = () => box.current && setTall(isTall(box.current.clientWidth, box.current.clientHeight));
        look();
        window.addEventListener("resize", look);
        return () => window.removeEventListener("resize", look);
    }, []);
    return (
        <div ref={box} aria-hidden data-enter="scene" className="pointer-events-none absolute inset-0 overflow-hidden">
            {SIGHTS.map(({ id, label, size, off = 0, name, tall: narrow }) => {
                const far = spotOf(id, props.places);
                const [x, y] = pointAt(wayTo(id), far, tall);
                const px = size * (!tall ? 1 : id === "sun" ? 0.42 : 0.62);
                const [ax, ay] = aside(off, tall);
                const side = tall ? narrow : name;
                return (
                    <div key={id} data-sight={id} data-far={far} className="absolute" style={{ left: `calc(${x}% + ${ax}px)`, top: `calc(${y}% + ${ay}px)` }}>
                        <div>
                            {id === "sun" && <Glare px={px} />}
                            {size > 0 ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={`/lightspeed/${id}.webp`} alt="" className="absolute max-w-none -translate-x-1/2 -translate-y-1/2" style={{ width: px }} />
                            ) : (
                                <Far star={id === "proxima"} />
                            )}
                        </div>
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
            {/* (over the lines, which come from behind it) */}
            <div data-earth className="absolute inset-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/lightspeed/earth.webp" alt="" className="absolute max-w-none -translate-x-1/2 -translate-y-1/2" style={EARTH[tall ? "tall" : "wide"]} />
            </div>
        </div>
    );
}

/** Where a name goes: clear of what it names, on the side it's given. (Saturn's rings reach out, not up.) */
function nameAt(px: number, ringed: boolean, side: "above" | "below" | "left" | "right"): React.CSSProperties {
    const clear = (ringed && side !== "left" && side !== "right" ? px * 0.32 : px / 2) + 8;
    return { [{ above: "bottom", below: "top", left: "right", right: "left" }[side]]: clear };
}

/** The Sun's light around it. */
const Glare = ({ px }: { px: number }) => (
    <span className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ width: px * 3.2, height: px * 3.2, background: "radial-gradient(closest-side, rgba(255,196,110,0.75) 30%, rgba(255,150,60,0.24) 44%, rgba(255,120,40,0.08) 66%, transparent)" }} />
);

/** The two too far to see as more than a point: Voyager 1, and the red star. */
function Far({ star }: { star: boolean }) {
    return star ? (
        <span className="absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: "radial-gradient(closest-side, #fff 3%, #ffd2b0 7%, rgba(255,110,60,0.55) 13%, rgba(255,80,40,0.16) 38%, transparent)" }} />
    ) : (
        <span className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-100 shadow-[0_0_8px_2px_rgba(253,230,138,0.6)]" />
    );
}
