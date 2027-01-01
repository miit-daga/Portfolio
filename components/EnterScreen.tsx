"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { m, AnimatePresence, useReducedMotion } from "framer-motion"
import { Porthole } from "./ui/porthole"
import { useLean } from "./entry/lean"
import { makeSky, whenSteady, type Sky } from "./entry/sky"
import { openSound, playBigBang, playPorthole, shutSound, wakeSound } from "./entry/sound"
import { BANG_AT, COLLAPSE_MS } from "./entry/times"

// The one style for every small label on this screen (the portal's ENTER, the
// press hint, the entry picker): same face, size and spacing; only colour varies
const LABEL = "font-mono text-[11px] uppercase tracking-[0.25em]";

interface EnterScreenProps {
    onAnimationComplete: () => void
    /** Called as the transition starts, so the site can render behind it and be revealed, not swapped in */
    onReveal?: () => void
    /** The entry to start on (the Big Bang after a Big Crunch); otherwise the porthole */
    variant?: "bang" | "porthole"
}

const ENTRIES = [
    { id: "porthole", label: "Porthole", hint: "fly through the window" },
    { id: "bang", label: "Big Bang", hint: "collapse, then bang (with sound)" },
] as const

// How the name and the portal leave: the Big Bang draws them in to the centre with the
// stars; through the porthole, they swell past you from the window as you fly at it
const SWALLOWED: [number, number, number, number] = [0.55, 0, 0.9, 0.4]
const LEAVING = {
    porthole: {
        animate: { opacity: [1, 0.8, 0], scale: [1, 1.18, 1.7] },
        transition: { duration: 0.55, ease: SWALLOWED, times: [0, 0.5, 1] },
    },
    bang: {
        animate: { opacity: [1, 1, 0], scale: [1, 0.55, 0] },
        transition: { duration: COLLAPSE_MS / 1000, ease: SWALLOWED, times: [0, 0.6, 1] },
    },
}

export const EnterScreen = ({ onAnimationComplete, onReveal, variant }: EnterScreenProps) => {
    // The visitor picks the entry under the portal, fresh each time
    const [choice, setChoice] = useState<"bang" | "porthole">(variant ?? "porthole")
    // the page reads what to start on (a Big Crunch just happened) after this
    // screen is already up, as it is in the page from the start
    useEffect(() => {
        if (variant) setChoice(variant)
    }, [variant])
    const porthole = choice === "porthole"
    useEffect(() => {
        // (not for someone this screen is hidden from)
        if (document.documentElement.hasAttribute("data-entered")) return
        const id = window.setTimeout(() => {
            try {
                openSound()
            } catch {
                /* no sound */
            }
        }, 400)
        return () => window.clearTimeout(id)
    }, [])
    // Through the porthole: the window's centre (the button's) and its reach
    const buttonRef = useRef<HTMLButtonElement>(null)
    const [origin, setOrigin] = useState("50% 50%")
    const [isTransitioning, setIsTransitioning] = useState(false) // pressed: the site is being put up behind
    const [going, setGoing] = useState(false) // and off
    const [banged, setBanged] = useState(false)
    const reduce = useReducedMotion()
    const lean = useLean(0.3, !reduce, isTransitioning)

    const canvasRef = useRef<HTMLCanvasElement>(null)
    const sky = useRef<Sky | null>(null)
    const pressed = useRef(false)

    /** Off, by the entry that was picked: the site is there now, and shows through the opening. */
    const go = useCallback(() => {
        const r = buttonRef.current?.getBoundingClientRect()
        const centre = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
        setOrigin(`${centre.x}px ${centre.y}px`)
        setGoing(true)
        performance.mark("entry-moving")
        if (!sky.current) return onAnimationComplete()
        sky.current.go({ kind: porthole ? "porthole" : "bang", c: centre, from: r ? r.width / 2 - 10 : 50, onBang: () => setBanged(true), done: onAnimationComplete })
        if (porthole) playPorthole()
        else playBigBang()
    }, [onAnimationComplete, porthole])

    const handleEnterClick = useCallback(() => {
        if (pressed.current) return
        pressed.current = true
        setIsTransitioning(true)
        if (!reduce) wakeSound()
        // The site goes up behind the black, which takes the browser a few frames: the press
        // shows meanwhile, and the entry sets off once they come steadily again
        onReveal?.()
        if (reduce) {
            shutSound()
            return void setTimeout(onAnimationComplete, 450)
        }
        whenSteady(() => !!document.querySelector("[data-hero]"), go)
    }, [onAnimationComplete, onReveal, reduce, go])

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.target as HTMLElement | null)?.closest?.("[data-entry-choice]")) return
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                handleEnterClick()
            }
        }
        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [handleEnterClick])

    useEffect(() => {
        if (!canvasRef.current) return
        sky.current = makeSky(canvasRef.current, !!reduce)
        return () => sky.current?.stop()
    }, [reduce])

    return (
        <m.div
            data-enter-screen
            className="fixed inset-0 z-[9999] overflow-hidden"
            initial={false}
            // reduced motion: the site is behind, and the sky simply fades
            animate={reduce && isTransitioning ? { opacity: 0 } : { opacity: 1 }}
            transition={{ duration: 0.45 }}
        >
          {/* The void: the sky and the portal. Once off, the sky's own canvas is the black */}
          <div className={`absolute inset-0 ${going ? "" : "bg-black"}`}>
            {/* The sky, and both ways in (entry/sky.ts) */}
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />

            {/* Soft vignette + central glow (static gradients, no filters) */}
            <div
                className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${going ? "opacity-0" : ""}`}
                style={{
                    background:
                        "radial-gradient(ellipse at center, rgba(45,212,191,0.06) 0%, transparent 55%), radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.8) 100%)",
                }}
            />

            {/* Center content - the name paints immediately (LCP), no opacity-0 entrance */}
            <m.div
                className="relative z-10 flex h-full flex-col items-center justify-center px-4 text-center"
                initial={false}
                style={porthole ? { transformOrigin: origin } : undefined}
                animate={going ? LEAVING[choice].animate : { opacity: 1, scale: 1 }}
                transition={LEAVING[choice].transition}
            >
                {/* Type on this screen: three styles and three colours. The name as in the
                    hero (Space Grotesk, bold, white), the line under it in Outfit with one
                    teal accent, and every small label in one shared mono style (LABEL) */}
                <h1 className="font-display mb-4 pb-2 text-4xl font-bold leading-[1.2] tracking-tight text-white sm:text-5xl md:text-6xl lg:text-7xl">
                    Miit Daga
                </h1>
                <div className="mx-auto mb-6 h-px w-32 bg-gradient-to-r from-transparent via-teal-300/70 to-transparent" />
                <p className="mb-12 text-lg font-light tracking-wide text-neutral-300 sm:text-xl md:text-2xl">
                    Navigate the <span className="text-teal-300">digital cosmos</span>
                </p>

                {/* Portal button */}
                <m.div {...lean}>
                <m.button
                    ref={buttonRef}
                    onClick={handleEnterClick}
                    disabled={isTransitioning}
                    aria-label="Enter the portfolio"
                    // (through the porthole, its glass is the opening from the first moment)
                    style={going && porthole ? { visibility: "hidden" } : undefined}
                    className="group relative flex h-32 w-32 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-black sm:h-36 sm:w-36"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: isTransitioning && !reduce ? 0.94 : 1 }}
                    transition={isTransitioning ? { duration: 0.12 } : { duration: 0.4, delay: 0.15 }}
                    whileHover={reduce ? undefined : { scale: 1.05 }}
                    whileTap={reduce ? undefined : { scale: 0.97 }}
                >
                    {/* Rotating dashed outer ring */}
                    <span className="absolute inset-0 animate-[spin_28s_linear_infinite] rounded-full border border-dashed border-teal-400/35 motion-reduce:animate-none" />
                    {/* Porthole: a live glimpse of the site behind the glass, under the ring */}
                    <Porthole reduce={reduce} />
                    {/* Glowing portal ring */}
                    <span className="absolute inset-2.5 rounded-full border border-teal-400/70 bg-teal-500/[0.06] shadow-[0_0_24px_rgba(45,212,191,0.3),inset_0_0_22px_rgba(45,212,191,0.15)] transition-all duration-300 group-hover:border-teal-300 group-hover:shadow-[0_0_42px_rgba(45,212,191,0.5),inset_0_0_30px_rgba(45,212,191,0.22)]" />
                    {/* (the label style, one step larger: it is the main button) */}
                    <span className="relative z-10 font-mono text-[13px] font-medium uppercase tracking-[0.25em] text-teal-300 transition-colors group-hover:text-white">
                        Enter
                    </span>
                </m.button>
                </m.div>

                <m.p
                    className={`mt-8 ${LABEL} text-neutral-500`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.5 }}
                >
                    {/* Per-device hint, chosen in CSS (globals.css) so the page as sent matches:
                        touch has no Enter key, Macs call it Return */}
                    <span className="enter-hint-press">
                        or press <span className="enter-key-other">Enter &#8629;</span>
                        <span className="enter-key-mac">Return &#9166;</span> to begin
                    </span>
                    <span className="enter-hint-tap">tap the portal to begin</span>
                </m.p>

                {/* The visitor's pick of entry */}
                <m.div
                    data-entry-choice
                    role="radiogroup"
                    aria-label="How to enter"
                    className={`mt-4 flex items-center gap-2 ${LABEL} text-neutral-500`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: isTransitioning ? 0 : 1 }}
                    transition={{ duration: 0.5, delay: isTransitioning ? 0 : 0.7 }}
                >
                    <span>Entry</span>
                    <span className="flex rounded-full border border-white/10 bg-white/[0.03] p-0.5">
                        {ENTRIES.map((e) => (
                            <button
                                key={e.id}
                                type="button"
                                role="radio"
                                aria-checked={choice === e.id}
                                title={e.hint}
                                disabled={isTransitioning}
                                onClick={() => setChoice(e.id)}
                                className={`rounded-full px-2.5 py-1 uppercase tracking-[0.25em] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-300 ${choice === e.id ? "bg-teal-400/15 text-teal-300" : "text-neutral-500 hover:text-neutral-300"}`}
                            >
                                {e.label}
                            </button>
                        ))}
                    </span>
                </m.div>

                {/* For someone with a minute: everything on one plain page (app/brief) */}
                <m.a
                    href="/brief"
                    // (Enter opens the portal; on this link it should follow the link)
                    onKeyDown={(e) => e.stopPropagation()}
                    className="mt-5 rounded-sm text-sm text-neutral-300 [@media(max-height:500px)]:hidden underline decoration-white/25 underline-offset-4 transition-colors hover:text-white hover:decoration-teal-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-300"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: isTransitioning ? 0 : 1 }}
                    transition={{ duration: 0.5, delay: isTransitioning ? 0 : 0.8 }}
                >
                    In a hurry? Read the one-page version
                </m.a>
            </m.div>

          </div>

            {/* The singularity: everything in one bright point, pulsing, then the bang */}
            <AnimatePresence>
                {going && !porthole && (
                    <m.div
                        key="point"
                        aria-hidden
                        className="pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 rounded-full"
                        style={{ x: "-50%", y: "-50%", background: "radial-gradient(circle, #ffffff 0%, #ffffff 7%, #ccfbf1 14%, rgba(45,212,191,0.6) 30%, rgba(99,102,241,0.18) 50%, transparent 70%)" }}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={banged ? { scale: [1, 4], opacity: [1, 0] } : { scale: [0, 0.3, 0.6, 0.42, 0.9], opacity: [0, 0.7, 1, 0.85, 1] }}
                        transition={banged ? { duration: 0.6, ease: "easeOut" } : { duration: BANG_AT / 1000, times: [0, 0.55, 0.72, 0.86, 1] }}
                    />
                )}
            </AnimatePresence>
        </m.div>
    )
}
