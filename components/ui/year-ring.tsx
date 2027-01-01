"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { gsap, isCalm, useMotion } from "@/lib/motion"
import { angleOf, draggedTo, msOf, newYearFrom, sameDayIn, yearsOf } from "@/lib/year-ring"

// The date in the solar system view, set by taking the Earth round the Sun: a lap is a
// year. It stands as the Earth in the view does, which goes along with it. Any day from
// year 1 to today; the year can be typed, too, and a few days worth seeing are ready.

const SIZE = 236
const R = 88 // the Earth's way round
const DAY = 1 / 365.25
const FIRST = 1
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const STEPS = [-100, -10, -1, 1, 10, 100]
const DAYS = [
  { name: "Halley's comet", on: "1986-02-09" },
  { name: "Voyager 1 leaves", on: "1977-09-05" },
  { name: "First steps on the Moon", on: "1969-07-20" },
  { name: "Galileo sees Jupiter's moons", on: "1610-01-07" },
]
// (what's done in here isn't done to the view behind it)
const keep = (e: React.SyntheticEvent) => e.stopPropagation()
const clamp = (years: number) => Math.min(yearsOf(Date.now()), Math.max(FIRST, years))
const spot = (deg: number, r: number) => ({ left: SIZE / 2 + Math.cos((deg * Math.PI) / 180) * r, top: SIZE / 2 - Math.sin((deg * Math.PI) / 180) * r })
const dayOf = (ms: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(ms)

type RingProps = {
  /** the date the view is at */
  date: Date
  /** where the Earth stands in it today, so that this one can stand there too (degrees) */
  stands: number
  /** shows the view at a date, at once */
  onHold: (ms: number) => void
  /** takes the view to a date, gliding */
  onGo: (ms: number) => void
}

/** The Earth taken round by hand; let go still moving, it goes on a while. */
function useEarth({ date, stands, onHold }: RingProps) {
  const [newYear] = useState(() => newYearFrom(stands, yearsOf(Date.now())))
  const ring = useRef<HTMLDivElement>(null)
  const [at] = useState(() => ({ years: yearsOf(date.getTime()) }))
  const [years, setYears] = useState(at.years)
  const held = useRef<{ t: number; v: number } | null>(null)
  const fling = useRef<gsap.core.Tween | null>(null)
  const put = useCallback(
    (to: number) => {
      at.years = clamp(to)
      setYears(at.years)
      onHold(msOf(at.years))
    },
    [at, onHold],
  )
  // (the view goes its own way too: rewinding, or gliding to a day)
  useEffect(() => {
    if (held.current || fling.current?.isActive()) return
    at.years = yearsOf(date.getTime())
    setYears(at.years)
  }, [date, at])
  // any press or key stops a fling, or it would carry on over whatever was chosen
  useEffect(() => {
    const stop = () => fling.current?.kill()
    window.addEventListener("pointerdown", stop, true)
    window.addEventListener("keydown", stop, true)
    return () => {
      stop()
      window.removeEventListener("pointerdown", stop, true)
      window.removeEventListener("keydown", stop, true)
    }
  }, [])
  const angleAt = (e: React.PointerEvent) => {
    const b = ring.current!.getBoundingClientRect()
    return (Math.atan2(b.top + b.height / 2 - e.clientY, e.clientX - b.left - b.width / 2) * 180) / Math.PI
  }
  const hand = {
    onPointerDown: (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      held.current = { t: e.timeStamp, v: 0 }
      put(draggedTo(at.years, angleAt(e), newYear))
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!held.current) return
      const was = at.years
      put(draggedTo(was, angleAt(e), newYear))
      const dt = Math.max(1, e.timeStamp - held.current.t)
      held.current = { t: e.timeStamp, v: held.current.v * 0.5 + ((at.years - was) / dt) * 0.5 }
    },
    onPointerUp: (e: React.PointerEvent) => {
      const { t, v } = held.current ?? { t: 0, v: 0 }
      held.current = null
      if (isCalm() || e.timeStamp - t > 80 || Math.abs(v) < 0.0002) return
      const thrown = { years: at.years }
      fling.current = gsap.to(thrown, { years: clamp(at.years + v * 900), duration: 1.9, ease: "power3.out", onUpdate: () => (held.current ? undefined : put(thrown.years)) })
    },
    onPointerCancel: () => (held.current = null),
    onKeyDown: (e: React.KeyboardEvent) => {
      const by = { ArrowLeft: -DAY, ArrowDown: -DAY, ArrowRight: DAY, ArrowUp: DAY, PageUp: 1 / 12, PageDown: -1 / 12 }[e.key]
      if (!by) return
      e.preventDefault()
      put(at.years + by)
    },
  }
  return { ring, years, newYear, hand }
}

/** The year, in the middle, where the Sun is: it can be typed over. */
function Year({ ms, onYear }: { ms: number; onYear: (y: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null)
  const year = new Date(ms).getUTCFullYear()
  const set = () => {
    const y = Number(typed)
    if (typed && y >= FIRST) onYear(y)
    setTyped(null)
  }
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
      <input
        value={typed ?? String(year)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setTyped(e.target.value.replace(/\D/g, "").slice(0, 4))}
        onBlur={set}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        inputMode="numeric"
        aria-label="The year"
        className="pointer-events-auto w-[92px] rounded-md bg-transparent text-center font-display text-[34px] font-bold leading-none tabular-nums text-white [text-shadow:0_0_18px_rgba(251,146,60,0.9)] focus:bg-black/40 focus:outline-none"
      />
      <p className="mt-1 text-[13px] text-amber-100">{dayOf(ms)}</p>
    </div>
  )
}

/** The ring itself: the months round it, the Earth on it, and the year in the middle. */
function Dial({ go, ...props }: RingProps & { go: (ms: number) => void }) {
  const { ring, years, newYear, hand } = useEarth(props)
  const ms = msOf(years)
  const month = new Date(ms).getUTCMonth()
  const year = new Date(ms).getUTCFullYear()
  return (
    <div ref={ring} data-year-ring className="relative mx-auto" style={{ width: SIZE, height: SIZE }}>
      <div aria-hidden className="absolute inset-[62px] rounded-full bg-[radial-gradient(circle,rgba(251,146,60,0.42),rgba(251,146,60,0.12)_55%,transparent_72%)]" />
      <div aria-hidden className="absolute rounded-full border border-white/20" style={{ inset: SIZE / 2 - R }} />
      {MONTHS.map((m, i) => (
        <span key={m} aria-hidden className={`absolute -translate-x-1/2 -translate-y-1/2 text-[11px] ${month === i ? "font-semibold text-amber-200" : "text-neutral-500"}`} style={spot(angleOf((i + 0.5) / 12, newYear), R + 20)}>
          {m}
        </span>
      ))}
      <Year ms={ms} onYear={(y) => go(sameDayIn(ms, y))} />
      <div
        {...hand}
        role="slider"
        tabIndex={0}
        aria-label="The Earth, on its way round the Sun"
        aria-valuemin={FIRST}
        aria-valuemax={new Date().getUTCFullYear()}
        aria-valuenow={year}
        aria-valuetext={`${dayOf(ms)} ${year}`}
        className="group absolute grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-full focus-visible:outline-none active:cursor-grabbing"
        style={spot(angleOf(years, newYear), R)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/lightspeed/earth.webp" alt="" draggable={false} className="h-7 w-7 rounded-full shadow-[0_0_14px_3px_rgba(125,211,252,0.55)] group-focus-visible:ring-2 group-focus-visible:ring-amber-200" />
      </div>
    </div>
  )
}

export function YearRing(props: RingProps & { onClose: () => void }) {
  const { date, onGo, onClose } = props
  const box = useRef<HTMLDivElement>(null)
  const ms = date.getTime()
  const go = (to: number) => onGo(Math.max(sameDayIn(ms, FIRST), Math.min(Date.now(), to)))
  const year = new Date(ms).getUTCFullYear()
  const last = new Date().getUTCFullYear()
  useMotion(box, () => {
    gsap.from("[data-year-ring]", { scale: 0.7, rotate: 50, opacity: 0, duration: 0.8, ease: "power3.out" })
    gsap.from("[data-row]", { y: 10, opacity: 0, duration: 0.4, stagger: 0.07, delay: 0.2 })
  })
  // (Esc puts this away, not the whole view)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener("keydown", key, true)
    return () => window.removeEventListener("keydown", key, true)
  }, [onClose])
  const small = "h-8 rounded-md border border-white/15 px-0 text-[13px] tabular-nums text-neutral-200 transition-colors hover:border-amber-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:opacity-30"
  return (
    <div ref={box} role="dialog" aria-label="Go to a date" onPointerDown={keep} onClick={keep} onWheel={keep} className="pointer-events-auto w-[268px] rounded-2xl border border-white/15 bg-neutral-950/85 p-4 text-left shadow-[0_24px_60px_rgba(0,0,0,0.7)] backdrop-blur-md">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] leading-snug text-neutral-300">Drag the Earth round the Sun. One lap is a year.</p>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-lg leading-none text-neutral-400 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200">
          ×
        </button>
      </div>
      <Dial {...props} go={go} />
      <div data-row className="mt-1 grid grid-cols-6 gap-1" aria-label="Years on or back">
        {STEPS.map((s) => (
          <button key={s} type="button" disabled={year + s < FIRST || year + s > last} onClick={() => go(sameDayIn(ms, year + s))} aria-label={`${Math.abs(s)} ${Math.abs(s) === 1 ? "year" : "years"} ${s < 0 ? "back" : "on"}`} className={small}>
            {s > 0 ? `+${s}` : `−${-s}`}
          </button>
        ))}
      </div>
      <div data-row className="mt-3 space-y-0.5 border-t border-white/10 pt-2">
        {DAYS.map((d) => (
          <button key={d.on} type="button" onClick={() => onGo(Date.parse(`${d.on}T12:00:00Z`))} className="flex w-full justify-between rounded-md px-1.5 py-1 text-[13px] text-neutral-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200">
            {d.name}
            <span className={`tabular-nums ${dayOf(date.getTime()) === dayOf(Date.parse(d.on)) && year === Number(d.on.slice(0, 4)) ? "text-amber-200" : "text-neutral-500"}`}>{d.on.slice(0, 4)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
