"use client"

import { useEffect, useRef } from "react"
import { cubicBezier } from "framer-motion"
import { cn } from "@/utils/cn"
import { onBeat } from "@/lib/calm"

// The hero's line, typed out, held, taken back, and typed again. It moves on the
// page's shared beat (lib/calm.ts), and between times nothing runs at all: as an
// animation to each letter it had all of them at work on every frame, 120 a second.

const ease = cubicBezier(0.42, 0, 0.58, 1)
const TYPE = { each: 0.1, fade: 0.3 } // seconds between letters, and for one to come in
const TAKE = { each: 0.02, fade: 0.1 } // and to go, from the last
const BLINK = 0.8 // the cursor, from nothing to full
const PAUSE_MS = 500

const upTo = (t: number, i: number, { each, fade }: typeof TYPE) => ease(Math.min(1, Math.max(0, (t - i * each) / fade)))

/** Plays the line on these letters until it's stopped. `live`: whether it's on the screen. */
function play(letters: HTMLElement[], cursor: HTMLElement, live: () => boolean, holdMs: number) {
    let stop: (() => void) | null = null
    let timer = 0
    const amber = (getComputedStyle(cursor).backgroundColor.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)

    /** Runs a step on each beat for so many seconds, then goes on to the next thing. */
    const run = (seconds: number, step: (t: number) => void, then: () => void) => {
        let from: number | null = null
        stop = onBeat((now) => {
            const t = (now - (from ??= now)) / 1000
            step(t)
            if (t < seconds) return
            stop?.()
            stop = null
            then()
        })
    }
    const wait = (ms: number, then: () => void) => (timer = window.setTimeout(then, ms))
    const last = letters.length - 1

    const type = () => {
        for (const l of letters) Object.assign(l.style, { display: "none", opacity: "0" })
        cursor.style.display = "inline-block"
        run(
            last * TYPE.each + TYPE.fade,
            (t) => {
                letters.forEach((l, i) => {
                    if (l.style.opacity === "1" || t < i * TYPE.each) return
                    l.style.display = "inline-block"
                    l.style.opacity = String(upTo(t, i, TYPE))
                })
                const p = (t / BLINK) % 2
                const lit = ease(p < 1 ? p : 2 - p)
                cursor.style.opacity = lit.toFixed(3)
                cursor.style.backgroundColor = `rgb(${amber.map((c) => Math.round(c + (255 - c) * lit)).join(",")})`
            },
            hold,
        )
    }
    // (off the screen it stays at the full line)
    const hold = () => {
        cursor.style.display = "none"
        const next = () => (live() ? take() : wait(300, next))
        wait(holdMs, next)
    }
    const take = () =>
        run(
            last * TAKE.each + TAKE.fade,
            (t) => letters.forEach((l, i) => (l.style.opacity = String(1 - upTo(t, last - i, TAKE)))),
            () => wait(PAUSE_MS, type),
        )
    type()
    return () => {
        stop?.()
        window.clearTimeout(timer)
    }
}

// (the same object each time, so a render never puts the letters back)
const UNTYPED = { display: "none", opacity: 0 }
const CURSOR = { height: "1em", opacity: 0 }

export const HeroTypewriterEffect = ({
    words,
    className,
    cursorClassName,
    repeatDelay = 5000,
    isGlitching = false,
}: {
    words: { text: string; className?: string }[]
    className?: string
    cursorClassName?: string
    repeatDelay?: number
    isGlitching?: boolean
}) => {
    const line = useRef<HTMLSpanElement>(null)
    const cursor = useRef<HTMLSpanElement>(null)

    useEffect(() => {
        const el = line.current
        if (!el || !cursor.current) return
        const blinker = cursor.current
        const letters = [...el.querySelectorAll<HTMLElement>("[data-letter]")]
        // Less motion: the line is simply there
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            for (const l of letters) Object.assign(l.style, { display: "inline-block", opacity: "1" })
            blinker.style.display = "none"
            return
        }
        let live = false
        let stop: (() => void) | null = null
        const io = new IntersectionObserver(
            ([e]) => {
                live = e.isIntersecting
                if (live) stop ??= play(letters, blinker, () => live, repeatDelay)
            },
            { rootMargin: "200px" },
        )
        io.observe(el.parentElement ?? el)
        return () => {
            io.disconnect()
            stop?.()
        }
    }, [repeatDelay])

    return (
        <div className={cn("text-base sm:text-xl md:text-3xl lg:text-5xl font-bold text-center relative", className, isGlitching && "text-glitch")}>
            <div className="inline-flex items-center justify-center">
                <span ref={line} className="inline">
                    {words.map((word, w) => (
                        <span key={w} className="inline-block">
                            {word.text.split("").map((char, i) => (
                                // A word's own colour replaces the default (dark:text-white
                                // would otherwise win over it)
                                <span key={i} data-letter style={UNTYPED} className={cn(!word.className && "dark:text-white text-black", word.className)}>
                                    {char}
                                </span>
                            ))}
                            &nbsp;
                        </span>
                    ))}
                </span>
                <span ref={cursor} aria-hidden className={cn("relative inline-block w-[4px] rounded-sm", cursorClassName)} style={CURSOR} />
            </div>
        </div>
    )
}
