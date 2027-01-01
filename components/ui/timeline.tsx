"use client"
import {
  useScroll,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useReducedMotion,
} from "framer-motion"
import type React from "react"
import { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { LitRocket } from "./rocket"

interface TimelineEntry {
  title: string
  content: React.ReactNode
}

// Colours the flown path, milestones, exhaust and lit titles. Work Experience
// passes its section accent; the teal default keeps the old look for any other
// caller.
export type TimelineAccent = {
  hex: string
  light: string
  pale: string
  rgb: [number, number, number]
}

const DEFAULT_ACCENT: TimelineAccent = {
  hex: "#2dd4bf",
  light: "#5eead4",
  pale: "#99f6e4",
  rgb: [45, 212, 191],
}

// --- Flight-path geometry (left rail, in pixels) ---
const RAIL_W = 60
const MID_X = 30
const AMP = 15
const SAMPLES = 140

const ROCKET_W = 30
const ROCKET_H = 36

export const Timeline = ({
  data,
  accent = DEFAULT_ACCENT,
}: {
  data: TimelineEntry[]
  accent?: TimelineAccent
}) => {
  const ref = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const shouldReduceMotion = useReducedMotion()

  const [height, setHeight] = useState(0)
  const [pathLength, setPathLength] = useState(0)
  const [ballYs, setBallYs] = useState<number[]>([])
  const [glowingBalls, setGlowingBalls] = useState<Set<number>>(new Set())
  // Sampled path points so scroll frames never call getPointAtLength (slow DOM API)
  const pointCacheRef = useRef<{ x: number; y: number }[]>([])

  // Touch-first devices (phones AND tablets) get the lite timeline: their GPUs
  // can't repaint the animated full-height SVG every scroll frame. Small
  // laptops keep the full version (their primary pointer is fine).
  const [isMobile, setIsMobile] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse), (max-width: 767px)")
    const update = () => setIsMobile(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [])

  const itemRefs = useRef<(HTMLDivElement | null)[]>([])
  const setItemRef = useCallback((el: HTMLDivElement | null, index: number) => {
    itemRefs.current[index] = el
  }, [])

  // One sine bump roughly per item so the rocket weaves down the rail.
  const periods = Math.max(2, data.length * 0.75)

  const pathPoint = useCallback(
    (t: number) => ({
      x: MID_X + AMP * Math.sin(t * periods * 2 * Math.PI),
      y: t * height,
    }),
    [height, periods],
  )

  const pathD = useMemo(() => {
    if (height <= 0) return `M ${MID_X} 0`
    let d = ""
    for (let i = 0; i <= SAMPLES; i++) {
      const { x, y } = pathPoint(i / SAMPLES)
      d += `${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)} `
    }
    return d.trim()
  }, [height, pathPoint])

  // Measure overall height
  useEffect(() => {
    const measure = () => {
      if (ref.current) setHeight(ref.current.getBoundingClientRect().height)
    }
    measure()
    // (a job card opening grows the rows with no resize of the window)
    const ro = new ResizeObserver(measure)
    if (ref.current) ro.observe(ref.current)
    window.addEventListener("resize", measure)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [data])

  // Measure the path length once it's drawn, and cache sampled points so the
  // scroll handler is pure array math
  useEffect(() => {
    if (pathRef.current && height > 0) {
      const len = pathRef.current.getTotalLength()
      setPathLength(len)
      const SAMPLES_CACHE = 400
      const pts: { x: number; y: number }[] = []
      for (let i = 0; i <= SAMPLES_CACHE; i++) {
        const pt = pathRef.current.getPointAtLength((i / SAMPLES_CACHE) * len)
        pts.push({ x: pt.x, y: pt.y })
      }
      pointCacheRef.current = pts
      // Start the glowing path fully hidden to avoid a one-frame flash
      if (!shouldReduceMotion) revealOffset.set(len)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathD, height, shouldReduceMotion])

  // Measure each milestone's vertical centre (breakpoint-agnostic)
  useEffect(() => {
    const measureBalls = () => {
      const ys = itemRefs.current.map((el) =>
        el ? el.offsetTop + el.offsetHeight / 2 : 0,
      )
      setBallYs((prev) =>
        ys.length === prev.length && ys.every((y, i) => Math.abs(y - prev[i]) < 1)
          ? prev
          : ys,
      )
    }
    measureBalls()
    window.addEventListener("resize", measureBalls)
    return () => window.removeEventListener("resize", measureBalls)
  }, [data, height])

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 10%", "end 50%"],
  })
  // Spring between scroll and the rocket: mobile scroll events arrive in
  // bursts, so driving from a spring keeps the motion frame-smooth between them
  const progressSpring = useSpring(scrollYProgress, { stiffness: 170, damping: 26, restDelta: 0.0001 })

  // Rocket transform + trail (motion values, no re-renders)
  const rocketX = useMotionValue(MID_X - ROCKET_W / 2)
  const rocketY = useMotionValue(-ROCKET_H)
  const rocketRot = useMotionValue(180)
  const rocketRotSpring = useSpring(rocketRot, { stiffness: 120, damping: 16 })
  const rocketCX = useMotionValue(MID_X)
  const rocketCY = useMotionValue(0)
  const revealOffset = useMotionValue(0)

  // Track scroll direction so the rocket flips to face the way it travels
  const prevProgress = useRef(0)
  const travelDir = useRef(1) // 1 = down, -1 = up

  // Exhaust particles lag behind the rocket via chained springs
  const t1x = useSpring(rocketCX, { stiffness: 200, damping: 22 })
  const t1y = useSpring(rocketCY, { stiffness: 200, damping: 22 })
  const t2x = useSpring(t1x, { stiffness: 170, damping: 24 })
  const t2y = useSpring(t1y, { stiffness: 170, damping: 24 })
  const t3x = useSpring(t2x, { stiffness: 150, damping: 26 })
  const t3y = useSpring(t2y, { stiffness: 150, damping: 26 })

  const applyProgress = useCallback(
    (latest: number, dir = 1) => {
      const pts = pointCacheRef.current
      if (pts.length < 2 || pathLength <= 0) return
      const p = Math.max(0, Math.min(1, latest))
      const f = p * (pts.length - 1)
      const sample = (ff: number) => {
        const j = Math.max(0, Math.min(pts.length - 2, Math.floor(ff)))
        const u = Math.min(1, Math.max(0, ff - j))
        return {
          x: pts[j].x + (pts[j + 1].x - pts[j].x) * u,
          y: pts[j].y + (pts[j + 1].y - pts[j].y) * u,
        }
      }
      const pt = sample(f)
      // Central difference keeps the heading continuous (per-segment angles snap)
      const behind = sample(f - 2)
      const ahead = sample(f + 2)
      const theta = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI

      rocketCX.set(pt.x)
      rocketCY.set(pt.y)
      rocketX.set(pt.x - ROCKET_W / 2)
      rocketY.set(pt.y - ROCKET_H / 2)
      // Face down the path when scrolling down, flip 180° when scrolling up
      rocketRot.set(theta + 90 + (dir < 0 ? 180 : 0))
      revealOffset.set(pathLength * (1 - p))

      setGlowingBalls((prev) => {
        const next = new Set<number>()
        ballYs.forEach((y, i) => {
          if (pt.y >= y - 4) next.add(i)
        })
        if (next.size === prev.size && Array.from(next).every((v) => prev.has(v))) {
          return prev
        }
        return next
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pathLength, ballYs],
  )

  useMotionValueEvent(progressSpring, "change", (latest) => {
    if (shouldReduceMotion) return
    const delta = latest - prevProgress.current
    // Deadzone avoids flicker from tiny scroll jitters
    if (Math.abs(delta) > 0.0005) {
      travelDir.current = delta < 0 ? -1 : 1
    }
    prevProgress.current = latest
    applyProgress(latest, travelDir.current)
  })

  // Apply the correct initial state once measured (and handle reduced motion)
  useEffect(() => {
    if (pathLength <= 0) return
    if (shouldReduceMotion) {
      revealOffset.set(0)
      setGlowingBalls(new Set(ballYs.map((_, i) => i)))
    } else {
      applyProgress(scrollYProgress.get())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyProgress, shouldReduceMotion, pathLength, ballYs])

  const planets = ballYs.map((y) => pathPoint(height > 0 ? y / height : 0))
  const glow = (alpha: number) => `rgba(${accent.rgb.join(", ")}, ${alpha})`
  const pathGlow = `drop-shadow(0 0 5px ${glow(0.85)})`

  return (
    <div className="w-full font-sans md:px-10 mb-20 -mt-10" ref={containerRef}>
      <div ref={ref} className="relative max-w-7xl mx-auto pb-20">
        {data.map((item, index) => (
          <div
            key={item.title + index}
            className="flex flex-col md:flex-row justify-start pt-10 md:pt-20 md:gap-10"
          >
            <div
              ref={(el) => setItemRef(el, index)}
              className="flex items-center md:w-1/3 pl-20 mb-4 md:mb-0"
            >
              <h3
                data-sky-avoid
                className={`text-xl lg:text-2xl font-bold md:pl-4 transition-colors duration-500 ${
                  glowingBalls.has(index) ? "" : "text-neutral-400"
                }`}
                style={{
                  color: glowingBalls.has(index) ? accent.light : undefined,
                  // (a soft dark edge under its glow, so it reads over the background's Sun too)
                  textShadow: glowingBalls.has(index)
                    ? `0 1px 3px rgba(2, 6, 23, 0.85), 0 0 18px ${glow(0.35)}`
                    : "0 1px 3px rgba(2, 6, 23, 0.85)",
                  transition: "color 0.5s, text-shadow 0.5s",
                }}
              >
                {item.title}
              </h3>
            </div>
            <div className="relative w-full md:w-2/3 pl-20 md:pl-0 pr-4">
              {item.content}
            </div>
          </div>
        ))}

        {/* --- Flight path + milestones --- */}
        <svg
          className="absolute left-0 top-0 pointer-events-none"
          width={RAIL_W}
          height={height}
          style={{ overflow: "visible" }}
          aria-hidden
        >
          {/* A dark edge under the trajectory, the flown path and the planets, so they
              still read where they cross something bright (the background's Sun);
              over dark space it doesn't show */}
          <path d={pathD} fill="none" stroke="rgba(2, 6, 23, 0.7)" strokeWidth={5} strokeDasharray="2 7" strokeLinecap="round" />
          {pathLength > 0 && !isMobile && (
            <motion.path
              d={pathD}
              fill="none"
              stroke="rgba(2, 6, 23, 0.75)"
              strokeWidth={6}
              strokeLinecap="round"
              style={{ strokeDasharray: pathLength, strokeDashoffset: revealOffset }}
            />
          )}
          {/* Dim dashed trajectory */}
          <path
            ref={pathRef}
            d={pathD}
            fill="none"
            stroke="rgba(148, 163, 184, 0.25)"
            strokeWidth={2}
            strokeDasharray="2 7"
            strokeLinecap="round"
          />
          {/* Glowing flown path (revealed up to the rocket). Desktop only:
              animating dashoffset repaints the full-height SVG every frame,
              which no phone GPU keeps up with. */}
          {pathLength > 0 && !isMobile && (
            <motion.path
              d={pathD}
              fill="none"
              stroke={accent.hex}
              strokeWidth={2.5}
              strokeLinecap="round"
              style={{
                strokeDasharray: pathLength,
                strokeDashoffset: revealOffset,
                filter: pathGlow,
              }}
            />
          )}
          {/* Milestone planets */}
          {planets.map((pt, i) => {
            const lit = glowingBalls.has(i)
            return (
              <g key={i} transform={`translate(${pt.x} ${pt.y})`}>
                <circle r={8.5} fill="none" stroke="rgba(2, 6, 23, 0.75)" strokeWidth={3} />
                <circle
                  r={6}
                  fill={lit ? accent.hex : "#1f2937"}
                  stroke={lit ? accent.pale : "#475569"}
                  strokeWidth={1.5}
                  style={{
                    filter: lit && !isMobile ? `drop-shadow(0 0 6px ${glow(0.95)})` : "none",
                    transition: "fill 0.3s, stroke 0.3s, filter 0.3s",
                  }}
                />
                {lit && !shouldReduceMotion && (
                  <motion.circle
                    r={6}
                    fill="none"
                    stroke={accent.pale}
                    strokeWidth={1.5}
                    initial={{ scale: 1, opacity: 0.8 }}
                    animate={{ scale: 3.2, opacity: 0 }}
                    transition={{ duration: 1, ease: "easeOut" }}
                  />
                )}
              </g>
            )
          })}
        </svg>

        {/* --- Exhaust particles (desktop only) --- */}
        {!shouldReduceMotion && !isMobile && (
          <>
            <motion.div
              className="absolute left-0 top-0 h-2.5 w-2.5 rounded-full blur-[1px] pointer-events-none"
              style={{ x: t1x, y: t1y, marginLeft: -5, marginTop: -5, background: accent.light, opacity: 0.7 }}
            />
            <motion.div
              className="absolute left-0 top-0 h-2 w-2 rounded-full blur-[1px] pointer-events-none"
              style={{ x: t2x, y: t2y, marginLeft: -4, marginTop: -4, background: accent.hex, opacity: 0.5 }}
            />
            <motion.div
              className="absolute left-0 top-0 h-1.5 w-1.5 rounded-full blur-[2px] pointer-events-none"
              style={{ x: t3x, y: t3y, marginLeft: -3, marginTop: -3, background: accent.pale, opacity: 0.4 }}
            />
          </>
        )}

        {/* --- The rocket (desktop only; phones get the static path + igniting planets) --- */}
        {!shouldReduceMotion && !isMobile && (
          <motion.div
            className="absolute left-0 top-0 z-10 pointer-events-none"
            style={{ x: rocketX, y: rocketY, rotate: rocketRotSpring }}
          >
            <LitRocket
              style={{
                width: ROCKET_W,
                height: ROCKET_H,
                filter: isMobile ? "none" : `drop-shadow(0 0 6px ${glow(0.5)})`,
              }}
            />
          </motion.div>
        )}
      </div>
    </div>
  )
}
