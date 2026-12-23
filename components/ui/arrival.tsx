"use client";
import { useLayoutEffect, useRef } from "react";
import { EARTH, seenKey, type Arriving } from "@/lib/arriving";

// How three pages make their entrance, once a session (lib/arriving.ts says when):
//   resume   the old computer drifts in from space, turning, and drops onto its desk.
//            It's starting up all the while, so the resume is there no later
//   arcade   out of hyperspace: the stars' streaks shorten, and the games come out of
//            the distance one after another, each lit in its own colour as it lands
//   isro     the Earth in the middle of the screen, three satellites drawing their orbits
//            round it in saffron, white and green; then all of it glides to where the
//            page's live globe is, which takes over
// About two seconds each; a key, a press or the wheel hurries them along, and nothing
// is in the way of a press meanwhile. The movements are the browser's own animations,
// played apart from the page's work. What moves is marked data-arrive.

type Played = { all: Animation[]; stop?: () => void };
const parts = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-arrive="${name}"]`)];
const fadeIn = (els: HTMLElement[], delay: number) => els.map((el) => el.animate([{ opacity: 0, transform: "translateY(-10px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay, easing: "ease-out", fill: "both" }));

function resume(): Played {
    const MS = 1750;
    const LANDS = 0.74; // of the way through, it touches down
    const [w, h] = [window.innerWidth, window.innerHeight];
    const frames: Keyframe[] = Array.from({ length: 71 }, (_, i) => {
        const t = i / 70;
        if (t <= LANDS) {
            // (its distance falls away evenly, so it seems to come faster the nearer it is, then slows)
            const f = t / LANDS;
            const e = 1 - (1 - f) ** 2.4;
            const away = 9 * (1 - e);
            const k = 1 / (1 + away);
            const off = 1 - e;
            return {
                offset: t,
                opacity: Math.min(1, f / 0.12),
                transform: `perspective(1600px) translate3d(${(off * w * 0.3).toFixed(1)}px, ${(-off * h * 0.3 - h * 0.022 * Math.min(1, e * 1.2)).toFixed(1)}px, 0) rotateY(${(-34 * off).toFixed(2)}deg) rotateZ(${(-46 * off + 1.6 * e).toFixed(2)}deg) scale(${k.toFixed(4)})`,
            };
        }
        // the drop, and two small bounces, the last of the turn settling out
        const g = (t - LANDS) / (1 - LANDS);
        const up = g < 0.34 ? 1 - (g / 0.34) ** 2 : g < 0.72 ? 0.2 * (1 - (((g - 0.53) / 0.19) ** 2)) : 0.05 * Math.max(0, 1 - ((g - 0.86) / 0.14) ** 2);
        const lean = g < 0.34 ? 1.6 * (1 - g / 0.34) : -0.35 * Math.sin((g - 0.34) * 9) * (1 - g);
        return { offset: t, opacity: 1, transform: `perspective(1600px) translate3d(0px, ${(-h * 0.022 * up).toFixed(2)}px, 0) rotateY(0deg) rotateZ(${lean.toFixed(3)}deg) scale(1)` };
    });
    const touch = MS * (LANDS + (1 - LANDS) * 0.34);
    return {
        all: [
            ...parts("computer").map((el) => el.animate(frames, { duration: MS, easing: "linear", fill: "both" })),
            // the desk's lights jump as it lands
            ...parts("desk").map((el) => el.animate([{ filter: "brightness(1)" }, { filter: "brightness(3.4)", offset: 0.12 }, { filter: "brightness(1)" }], { duration: 700, delay: touch, easing: "ease-out" })),
            ...fadeIn(parts("header"), 750),
        ],
    };
}

function arcade(): Played {
    const [w, h] = [window.innerWidth, window.innerHeight];
    const cards = parts("game");
    const all = [
        ...fadeIn(parts("header"), 250),
        ...cards.flatMap((el, i) => {
            const r = el.getBoundingClientRect();
            const [dx, dy] = [w / 2 - (r.left + r.width / 2), h * 0.46 - (r.top + r.height / 2)];
            const hue = getComputedStyle(el).getPropertyValue("--hue") || "45,212,191";
            const delay = 330 + i * 190;
            const come = Array.from({ length: 41 }, (_, n) => {
                const t = n / 40;
                const e = 1 - (1 - t) ** 3.2;
                const k = 1 / (1 + 22 * (1 - e) ** 1.35);
                // (straight out of the middle, a little past its place, and back into it)
                const over = 1 + 0.035 * Math.sin(Math.min(1, Math.max(0, (t - 0.55) / 0.45)) * Math.PI);
                return { offset: t, opacity: Math.min(1, t / 0.12), transform: `translate(${(dx * (1 - e)).toFixed(1)}px, ${(dy * (1 - e)).toFixed(1)}px) rotate(${((i - 1) * 9 * (1 - e)).toFixed(2)}deg) scale(${(k * over).toFixed(4)})` };
            });
            return [
                el.animate(come, { duration: 900, delay, easing: "linear", fill: "both" }),
                el.animate(
                    [
                        { boxShadow: `0 0 0 0 rgba(${hue},0)`, borderColor: "rgba(255,255,255,0.1)" },
                        { boxShadow: `0 0 70px 6px rgba(${hue},0.6)`, borderColor: `rgba(${hue},1)`, offset: 0.2 },
                        { boxShadow: `0 0 0 0 rgba(${hue},0)`, borderColor: "rgba(255,255,255,0.1)" },
                    ],
                    { duration: 950, delay: delay + 480, easing: "ease-out" },
                ),
            ];
        }),
    ];
    // Hyperspace, dropping out of it: the streaks shorten to stars
    const cv = document.createElement("canvas");
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = w * dpr;
    cv.height = h * dpr;
    cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1";
    document.body.appendChild(cv);
    const ctx = cv.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.lineCap = "round";
    const tints = ["190,215,255", "255,255,255", "153,246,228", "216,200,255"];
    const stars = Array.from({ length: 420 }, (_, i) => ({ a: Math.random() * Math.PI * 2, r: 30 + Math.random() * 900, z: 0.15 + Math.random() * 0.85, c: tints[i % 4] }));
    const LONG = 1250;
    const start = performance.now();
    let raf = 0;
    let last = start;
    const draw = (now: number) => {
        const t = Math.min(1, Math.max(0, now - start) / LONG);
        const speed = (1 - t) ** 2.6;
        const dt = Math.min(40, now - last) / 1000;
        last = now;
        ctx.clearRect(0, 0, w, h);
        for (const s of stars) {
            s.z -= speed * 1.9 * dt;
            if (s.z < 0.06) s.z = 1;
            const at = (z: number): [number, number] => [w / 2 + (Math.cos(s.a) * s.r * 0.42) / z, h * 0.46 + (Math.sin(s.a) * s.r * 0.42) / z];
            const [x, y] = at(s.z);
            const [u, v] = at(s.z + 0.012 + speed * 0.3);
            ctx.strokeStyle = `rgba(${s.c},${((1 - s.z * 0.75) * (1 - t ** 3) * 0.9).toFixed(3)})`;
            ctx.lineWidth = Math.min(2.6, 0.7 / s.z);
            ctx.beginPath();
            ctx.moveTo(u, v);
            ctx.lineTo(x, y);
            ctx.stroke();
        }
        if (t < 1) raf = requestAnimationFrame(draw);
        else cv.remove();
    };
    raf = requestAnimationFrame(draw);
    return {
        all,
        stop: () => {
            cancelAnimationFrame(raf);
            cv.remove();
        },
    };
}

const SVG = "http://www.w3.org/2000/svg";
function isro(): Played {
    const R = 150; // the still Earth's radius, in the middle of the screen
    const [w, h] = [window.innerWidth, window.innerHeight];

    const box = document.createElement("div");
    box.setAttribute("aria-hidden", "true");
    box.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;z-index:40;pointer-events:none";
    document.body.appendChild(box);
    const layer = () => {
        const s = document.createElementNS(SVG, "svg");
        s.setAttribute("viewBox", "-420 -420 840 840");
        s.style.cssText = "position:absolute;left:-420px;top:-420px;width:840px;height:840px;overflow:visible";
        return s;
    };
    const [back, front] = [layer(), layer()];
    const earth = new Image();
    earth.alt = "";
    earth.src = EARTH;
    earth.style.cssText = `position:absolute;left:${-R}px;top:${-R}px;width:${2 * R}px;height:${2 * R}px;max-width:none;border-radius:50%;box-shadow:0 0 60px 6px rgba(96,165,250,0.35)`;
    box.append(back, earth, front);

    const all: Animation[] = [];
    // three orbits: their tilt, size and colour (the flag's, the green a little lighter to show on black)
    const ORBITS = [
        { turn: -24, rx: 300, ry: 82, c: "#ff9933" },
        { turn: 38, rx: 268, ry: 74, c: "#ffffff" },
        { turn: 96, rx: 284, ry: 78, c: "#2eb84f" },
    ];
    ORBITS.forEach((o, i) => {
        const delay = 160 + i * 130;
        const LAP = 1050;
        const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
        // half behind the Earth, then half before it, each drawn as the satellite passes
        [
            { on: back, d: `M ${o.rx} 0 A ${o.rx} ${o.ry} 0 0 0 ${-o.rx} 0`, half: 0 },
            { on: front, d: `M ${-o.rx} 0 A ${o.rx} ${o.ry} 0 0 0 ${o.rx} 0`, half: 1 },
        ].forEach(({ on, d, half }) => {
            const p = document.createElementNS(SVG, "path");
            p.setAttribute("d", d);
            p.setAttribute("transform", `rotate(${o.turn})`);
            p.setAttribute("pathLength", "1");
            p.style.cssText = `fill:none;stroke:${o.c};stroke-width:2.5;stroke-linecap:butt;stroke-dasharray:1 1;stroke-dashoffset:1;opacity:${half ? 0.95 : 0.5}`;
            on.appendChild(p);
            const steps = Array.from({ length: 31 }, (_, n) => ({ offset: n / 30, strokeDashoffset: String(1 - Math.min(1, Math.max(0, ease(n / 30) * 2 - half))) }));
            all.push(p.animate(steps, { duration: LAP, delay, fill: "both" }));
        });
        const dot = document.createElementNS(SVG, "circle");
        dot.setAttribute("r", "6");
        dot.style.cssText = `fill:${o.c};filter:drop-shadow(0 0 7px ${o.c})`;
        front.appendChild(dot);
        const a = (o.turn * Math.PI) / 180;
        all.push(
            dot.animate(
                Array.from({ length: 61 }, (_, n) => {
                    const t = ease(n / 60) * Math.PI * 2;
                    const [x, y] = [o.rx * Math.cos(t), -o.ry * Math.sin(t)];
                    const hidden = y < 0 && Math.hypot(x, y) < R; // behind the Earth
                    return { offset: n / 60, opacity: n === 0 ? 0 : hidden ? 0 : 1, transform: `translate(${(x * Math.cos(a) - y * Math.sin(a)).toFixed(1)}px, ${(x * Math.sin(a) + y * Math.cos(a)).toFixed(1)}px)` };
                }),
                { duration: LAP, delay, fill: "both" },
            ),
        );
    });
    const at = (x: number, y: number, k: number) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(4)})`;
    const path = (x: number, y: number, k: number): Keyframe[] => [{ transform: at(w / 2, h / 2, 1) }, { transform: at(w / 2, h / 2, 1), offset: 0.56, easing: "cubic-bezier(0.6, 0, 0.2, 1)" }, { transform: at(x, y, k) }];
    const glide = box.animate(path(w * 0.38, h * 0.74, 0.5), { duration: 2250, fill: "both" });
    // The live globe comes in its own time: aimed at once it's there, if that's before
    // the glide sets off. (It opens in the middle of its box, 0.1156 of its height in radius.)
    let looking = 0;
    const look = () => {
        const r = document.querySelector("[data-live-globe]")?.getBoundingClientRect();
        if (r) return (glide.effect as KeyframeEffect).setKeyframes(path(r.left + r.width / 2, r.top + r.height / 2, (r.height * 0.1156) / R));
        if (Number(glide.currentTime ?? 0) < 1200) looking = requestAnimationFrame(look);
    };
    look();
    all.push(
        earth.animate([{ opacity: 0, transform: "scale(0.82) rotate(-10deg)" }, { opacity: 1, transform: "none" }], { duration: 600, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "both" }),
        glide,
        // the orbits open out and go as it settles, and the live globe is there
        ...[back, front].map((s) => s.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.9)" }], { duration: 650, delay: 1900, easing: "ease-in", fill: "forwards" })),
        earth.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 2230, fill: "forwards" }),
        ...fadeIn(parts("header"), 1350),
        // (the globe's own part of the page last, so there are never two Earths)
        ...parts("panel").map((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay: 2020, easing: "ease-out", fill: "both" })),
    );
    // (it waits a moment for the Earth's picture, never long)
    all.forEach((x) => x.pause());
    const go = () => all.forEach((x) => x.playState === "paused" && x.play());
    Promise.race([earth.decode().catch(() => {}), new Promise((done) => window.setTimeout(done, 600))]).then(go);
    return {
        all,
        stop: () => {
            cancelAnimationFrame(looking);
            box.remove();
        },
    };
}

const SHOW: Record<Arriving, () => Played> = { resume, arcade, isro };

export function Arrival({ page }: { page: Arriving }) {
    const played = useRef<Played | null>(null);
    useLayoutEffect(() => {
        const html = document.documentElement;
        if (html.getAttribute("data-arriving") !== page) return;
        const now = (played.current = SHOW[page]());
        html.removeAttribute("data-arriving"); // (the animations hold everything in place from here)
        let gone = false;
        const hurry = () => now.all.forEach((a) => a.updatePlaybackRate(4));
        const quiet = () => {
            window.removeEventListener("pointerdown", hurry, true);
            window.removeEventListener("keydown", hurry, true);
            window.removeEventListener("wheel", hurry);
        };
        window.addEventListener("pointerdown", hurry, true);
        window.addEventListener("keydown", hurry, true);
        window.addEventListener("wheel", hurry, { passive: true });
        Promise.all(now.all.map((a) => a.finished))
            .then(() => {
                if (gone) return;
                now.stop?.();
                now.all.forEach((a) => a.cancel()); // no transform left on anything
                quiet();
                try {
                    sessionStorage.setItem(seenKey(page), "1");
                } catch {
                    /* ignore */
                }
            })
            .catch(() => {});
        return () => {
            gone = true;
            quiet();
            now.stop?.();
            now.all.forEach((a) => a.cancel());
        };
    }, [page]);
    return null;
}
