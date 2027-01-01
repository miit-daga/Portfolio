"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useCollectibles, FRAGMENT_IDS, playPickup } from "./collectibles";
import { kolkataNow } from "@/lib/kolkata";
import { ALIEN_LINES, NIGHT_LINES, RETURN_LINES, SECTION_LINES, drawLine } from "./alien-lines";
import { createAlien, loadAlien, type AlienPlayer } from "./alien-player";
import { AlienBubble, AlienRide, AlienShard, type Shard } from "./alien-extras";

// After 10s of inactivity an alien walks in from the right edge, strolls towards
// the middle of the screen, turns to face you and browses around: he breathes,
// shifts his weight, looks this way and that, blinks. Any activity: a startled
// beat, then he turns and bolts back out.
//
//   He reads the room: most of his mutters are about whichever section is on
//   screen.
//   Catch him: click him before he gets away and he freezes, waves sheepishly
//   and hands over one of the site's hidden fragments, which flies to the
//   fragment counter.
//   If the hero is in view he waves at the astronaut, who waves back, or wakes
//   with a start if it is night in Kolkata.
//   At night (lib/kolkata.ts) he tiptoes in slowly with a torch.
//   He remembers you across visits ("You again?"), and the terminal's stats
//   command counts sightings and catches (localStorage).
//   Left alone long enough, his ride comes and beams him up.
//
// He is a 3D creature, path traced once, a picture for every moment of every
// movement; alien-player.ts plays them and moves him. His lines: alien-lines.ts.
const IDLE_MS = 10000;
// His pictures are fetched this long before he's due
const FETCH_MS = 4000;
// Browsing untouched this long, and his ride comes
const BEAM_AFTER_MS = 40000;
// Summoned from the command palette: he stays this long, ignoring the mouse
const SUMMONED_STAY_MS = 20000;
const SIGHTINGS_KEY = "alien-sightings";
const CAUGHT_KEY = "alien-caught";
// Where he waits, off the right edge
const OFF = 90;

const SECTION_IDS = ["about-me", "workex", "education", "skills-achievements", "projects", "publications", "contact"];

type Phase = "hidden" | "walkin" | "turnF" | "idle" | "startled" | "turnS" | "flee" | "caught" | "leave" | "beam";

const readCount = (k: string) => {
    try {
        return parseInt(localStorage.getItem(k) || "0", 10) || 0;
    } catch {
        return 0;
    }
};
const bumpCount = (k: string) => {
    try {
        localStorage.setItem(k, String(readCount(k) + 1));
    } catch {
        /* ignore */
    }
};

// Which part of the page he is looking at
function currentSection(): string | null {
    if (window.scrollY < window.innerHeight * 0.5) return "hero";
    const mid = window.innerHeight / 2;
    for (const id of SECTION_IDS) {
        const r = document.getElementById(id)?.getBoundingClientRect();
        if (r && r.top <= mid && r.bottom >= mid) return id;
    }
    return null;
}

export const IdleAlien = () => {
    const reduce = useReducedMotion();
    const { found, collect } = useCollectibles();
    const [phase, setPhase] = useState<Phase>("hidden");
    const [centerX, setCenterX] = useState(-300);
    const phaseRef = useRef<Phase>("hidden");
    phaseRef.current = phase;
    const lastActivity = useRef(Date.now());
    // Called in from the command palette: he knows you are there, so moving
    // does not startle him, and he leaves on his ride after a short visit
    const summoned = useRef(false);
    const idleSince = useRef(0);
    const containerRef = useRef<HTMLDivElement>(null);
    // Where he goes after turning away: sprinting (startled) or strolling (caught)
    const afterTurn = useRef<"flee" | "leave">("flee");
    const caughtThisVisit = useRef(false);
    const greetedAstronaut = useRef(false);
    // Seen on an earlier visit, and not yet greeted this session
    const returning = useRef(false);
    const [night, setNight] = useState(false);
    const player = useRef<AlienPlayer | null>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [beamStep, setBeamStep] = useState(0);
    const [shard, setShard] = useState<Shard | null>(null);

    useEffect(() => {
        try {
            returning.current = readCount(SIGHTINGS_KEY) > 0 && !sessionStorage.getItem("alien-welcomed-back");
        } catch {
            /* ignore */
        }
    }, []);

    useEffect(() => {
        if (reduce) return;
        const onActivity = () => {
            lastActivity.current = Date.now();
            if (summoned.current) return;
            if (phaseRef.current === "walkin" || phaseRef.current === "turnF" || phaseRef.current === "idle") {
                afterTurn.current = "flee";
                setPhase("startled");
            }
        };
        let coming = false;
        const events: (keyof WindowEventMap)[] = ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"];
        events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));

        const isNight = () => kolkataNow().mood.label === "probably asleep";
        // After a failed fetch, longer each time before the next: not once a second for ever
        let pause = 5000;
        let retryAt = 0;
        const fetchHim = async (dark: boolean) => {
            if (Date.now() < retryAt) return false;
            const here = await loadAlien(dark);
            if (!here) {
                retryAt = Date.now() + pause;
                pause = Math.min(pause * 2, 300_000);
            }
            return here;
        };
        const beginVisit = async () => {
            const dark = isNight();
            if (coming) return;
            coming = true;
            const here = await fetchHim(dark);
            coming = false;
            if (!here) return;
            // (gone back to work while his pictures were on their way)
            if (phaseRef.current !== "hidden" || (!summoned.current && Date.now() - lastActivity.current < IDLE_MS)) return;
            setNight(dark);
            caughtThisVisit.current = false;
            greetedAstronaut.current = false;
            bumpCount(SIGHTINGS_KEY);
            // To one side of the middle: dead centre put him on the hero's
            // scroll cue
            setCenterX(-Math.round(window.innerWidth * (window.innerWidth < 768 ? 0.5 : 0.42)));
            setPhase("walkin");
        };

        const interval = window.setInterval(() => {
            const p = phaseRef.current;
            if (p === "hidden" && !coming) summoned.current = false;
            const quiet = Date.now() - lastActivity.current;
            if (p === "hidden" && quiet >= FETCH_MS && quiet < IDLE_MS && !document.hidden) void fetchHim(isNight());
            if (p === "hidden" && quiet >= IDLE_MS && !document.hidden) {
                void beginVisit();
            } else if (p === "idle" && Date.now() - idleSince.current >= (summoned.current ? SUMMONED_STAY_MS : BEAM_AFTER_MS)) {
                setPhase("beam");
            }
        }, 1000);

        const onSummon = () => {
            if (phaseRef.current !== "hidden") return;
            summoned.current = true;
            retryAt = 0; // (asked for by name: try now)
            void beginVisit();
        };
        window.addEventListener("alien-summon", onSummon);

        return () => {
            events.forEach((ev) => window.removeEventListener(ev, onActivity));
            window.removeEventListener("alien-summon", onSummon);
            clearInterval(interval);
        };
    }, [reduce]);

    useEffect(() => {
        if (phase === "idle") idleSince.current = Date.now();
    }, [phase]);

    // A frozen "caught!" beat, then he turns and bolts
    useEffect(() => {
        if (phase !== "startled") return;
        const t = window.setTimeout(() => setPhase("turnS"), 550);
        return () => clearTimeout(t);
    }, [phase]);

    // ---- What he's doing, played out (alien-player.ts) ----
    const out = phase !== "hidden";
    useEffect(() => {
        if (!out || !canvasRef.current || !containerRef.current) return;
        const el = containerRef.current;
        const it = createAlien(canvasRef.current, (x) => (el.style.transform = `translateX(${x}px)`), OFF, night);
        player.current = it;
        return () => {
            it.dispose();
            player.current = null;
        };
    }, [out, night]);
    useEffect(() => {
        const it = player.current;
        if (!it) return;
        const leave = () => {
            lastActivity.current = Date.now();
            setPhase("hidden");
        };
        if (phase === "walkin") it.walkTo(centerX, () => setPhase("turnF"));
        else if (phase === "turnF") it.play("turn", () => setPhase("idle"));
        else if (phase === "idle") it.loop("idle");
        else if (phase === "startled") it.play("scare");
        else if (phase === "turnS") it.play(afterTurn.current === "flee" ? "away" : "back", () => setPhase(afterTurn.current));
        else if (phase === "flee") it.runTo(OFF, leave);
        else if (phase === "leave") it.strollTo(OFF, leave);
        else if (phase === "caught") it.loop("idle");
        // (centerX is set with the phase that uses it)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase]);
    useEffect(() => {
        if (beamStep === 3) player.current?.play("lift", () => player.current?.loop("hang"));
    }, [beamStep]);

    const wave = useCallback(() => {
        player.current?.play("wave", () => player.current?.loop("idle"));
    }, []);

    // Muttering while browsing: show a line, pause, show the next (shuffle
    // bags per pool, drawLine above, no repeats until a pool runs dry).
    // Vanishes the instant he's caught.
    const [bubble, setBubble] = useState<string | null>(null);
    const lastLine = useRef<string | null>(null);
    const draw = (name: string, pool: string[]) => {
        const line = drawLine(name, pool, lastLine.current);
        lastLine.current = line;
        return line;
    };
    useEffect(() => {
        if (phase !== "idle") {
            if (phase !== "caught" && phase !== "beam") setBubble(null);
            return;
        }
        // Lines that come first, before the mutters: a welcome back, then a
        // wave to the astronaut if the hero is in view
        // (`said` marks one as delivered, once it's on the screen: startled first, he says it next time)
        const queue: { text: string; hello?: boolean; said?: () => void }[] = [];
        if (returning.current) {
            queue.push({
                text: draw("return", RETURN_LINES),
                said: () => {
                    returning.current = false;
                    sessionStorage.setItem("alien-welcomed-back", "1");
                },
            });
        }
        // Someone read his floppy on the resume page (app/resume/disks.tsx)
        try {
            if (localStorage.getItem("alien-floppy-read") === "1" && !localStorage.getItem("alien-floppy-thanked")) {
                queue.push({ text: "You found my floppy! Don't tell the mothership.", said: () => localStorage.setItem("alien-floppy-thanked", "1") });
            }
            // ...or plugged in his USB drive on the terminal's desk (public/terminal.html)
            if (localStorage.getItem("alien-usb-read") === "1" && !localStorage.getItem("alien-usb-thanked")) {
                queue.push({ text: "You plugged in my drive! Very modern of you.", said: () => localStorage.setItem("alien-usb-thanked", "1") });
            }
        } catch {
            /* ignore */
        }
        if (!greetedAstronaut.current && currentSection() === "hero" && document.querySelector("[aria-label*='astronaut on a tether']")) {
            queue.push({ text: "Hey, little buddy!", hello: true });
            greetedAstronaut.current = true;
        }
        const nextLine = (): (typeof queue)[number] => {
            const q = queue.shift();
            if (q) return q;
            const section = currentSection();
            // Half about the room, the rest general; each pool runs through
            // all its lines before any repeats, and never the same line twice running
            const text =
                night && Math.random() < 0.35
                    ? draw("night", NIGHT_LINES)
                    : section && SECTION_LINES[section] && Math.random() < 0.5
                        ? draw(section, SECTION_LINES[section])
                        : draw("any", ALIEN_LINES);
            return { text };
        };
        let alive = true;
        let t: number;
        const showOne = (delay: number) => {
            t = window.setTimeout(() => {
                if (!alive) return;
                const line = nextLine();
                setBubble(line.text);
                try {
                    line.said?.();
                } catch {
                    /* ignore */
                }
                if (line.hello) {
                    wave();
                    window.dispatchEvent(new CustomEvent("alien-hello"));
                }
                t = window.setTimeout(() => {
                    if (!alive) return;
                    setBubble(null);
                    showOne(2400);
                }, 3800);
            }, delay);
        };
        showOne(1400);
        return () => {
            alive = false;
            clearTimeout(t);
        };
    }, [phase, night, wave]);

    // Caught: freeze, own up, hand over a fragment, stroll off
    const onCatch = useCallback(
        (e: React.PointerEvent) => {
            const p = phaseRef.current;
            if (caughtThisVisit.current || p === "hidden" || p === "beam" || p === "caught" || p === "leave") return;
            // Handled here, so the window's activity listener never sees it
            e.stopPropagation();
            e.preventDefault();
            caughtThisVisit.current = true;
            // (he stops where he stands, mid-escape or not)
            bumpCount(CAUGHT_KEY);
            setPhase("caught");
        },
        [],
    );

    useEffect(() => {
        if (phase !== "caught") return;
        setBubble("Okay, okay. You got me.");
        wave();
        const timers: number[] = [];
        timers.push(
            window.setTimeout(() => {
                const id = FRAGMENT_IDS.find((f) => !found.has(f));
                if (!id) {
                    setBubble("I'd tip you a shard, but you've found them all.");
                    return;
                }
                setBubble("Here. Don't tell the mothership.");
                const r = containerRef.current?.getBoundingClientRect();
                if (r) {
                    // From his hand to the fragment counter, bottom left
                    setShard({ from: { x: r.left + 10, y: r.top + r.height * 0.75 }, to: { x: 48, y: window.innerHeight - 44 }, key: Date.now() });
                }
                timers.push(
                    window.setTimeout(() => {
                        playPickup();
                        collect(id);
                        setShard(null);
                    }, 950),
                );
            }, 1300),
        );
        timers.push(
            window.setTimeout(() => {
                setBubble(null);
                afterTurn.current = "leave";
                setPhase("turnS");
            }, 4200),
        );
        return () => timers.forEach(clearTimeout);
        // found is read once, when the shard is chosen
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase, collect, wave]);

    // Beam-up: the saucer drops in, lights him up, lifts him, leaves
    useEffect(() => {
        if (phase !== "beam") {
            setBeamStep(0);
            return;
        }
        setBubble("Oh. That's my ride.");
        const steps = [
            [0, 1], // the saucer comes down
            [1300, 2], // beam on
            [1900, 3], // he rises
            [4300, 4], // beam off, the saucer leaves
        ] as const;
        const timers = steps.map(([ms, step]) => window.setTimeout(() => { setBeamStep(step); if (step === 3) setBubble(null); }, ms));
        timers.push(
            window.setTimeout(() => {
                lastActivity.current = Date.now();
                setPhase("hidden");
            }, 5400),
        );
        return () => timers.forEach(clearTimeout);
    }, [phase]);

    if (reduce) return null;

    const talking = phase === "idle" || phase === "caught" || phase === "beam";
    return (
        <>
            <AlienShard shard={shard} />
            <div className="pointer-events-none fixed bottom-[7%] right-0 z-[80]" aria-hidden>
                <AnimatePresence>
                    {out && (
                        <motion.div key="alien" exit={{ opacity: 0, transition: { duration: 0.2 } }}>
                            <div
                                ref={containerRef}
                                // The hero's name leans away from him (hero-name.tsx)
                                data-idle-alien
                                onPointerDown={onCatch}
                                // Catchable until he is gone; a click on him is not
                                // "activity", so it cannot startle him first
                                className={phase === "beam" || phase === "leave" ? "relative" : "pointer-events-auto relative cursor-pointer"}
                                style={{ width: 60, height: 140, transform: `translateX(${OFF}px)` }}
                            >
                                {phase === "beam" && <AlienRide step={beamStep} />}
                                <AlienBubble text={talking ? bubble : null} startled={phase === "startled"} />
                                {/* where he stands: his shadow, gone once he's off the ground */}
                                <span
                                    className="absolute -bottom-[3px] left-1/2 h-[9px] w-[62px] -translate-x-1/2 rounded-[50%] transition-opacity duration-500"
                                    style={{ background: "radial-gradient(ellipse, rgba(0,0,0,0.6), rgba(0,0,0,0.28) 45%, transparent 70%)", opacity: beamStep >= 3 ? 0 : 1 }}
                                />
                                {/* Lifted up the beam, shrinking into the distance */}
                                <motion.div
                                    className="absolute inset-0"
                                    animate={beamStep >= 3 ? { y: -330, scale: 0.28, opacity: [1, 1, 0] } : { y: 0, scale: 1, opacity: 1 }}
                                    transition={beamStep >= 3 ? { duration: 2.3, ease: [0.5, 0, 0.75, 0.6] } : { duration: 0 }}
                                >
                                    <canvas ref={canvasRef} className="pointer-events-none absolute left-1/2 max-w-none -translate-x-1/2" style={{ bottom: -8 }} />
                                </motion.div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </>
    );
};
