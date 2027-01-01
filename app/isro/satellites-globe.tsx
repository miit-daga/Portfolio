"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ecfToLookAngles, json2satrec, type OMMJsonObject } from "satellite.js";
import { EARTH_MAPS_HALF } from "@/app/arcade/earth";
import { CATEGORY, SATELLITES, SITES, type Category } from "@/lib/isro/satellites";
import type { Omm } from "@/app/api/isro/satellites/route";
import { sayGlobeIn } from "./headed-for";
import { keepsPace, R_KM, RAD, whereAt, type Live } from "./orbits";
import { buildSatellites, INSET, type Wish } from "./satellites-scene";

// India's active satellites, live, on a globe (for app/isro). Their orbits
// come from app/api/isro/satellites; where each one is, this moment, is
// worked out here in the browser (./orbits.ts), and drawn by
// ./satellites-scene.ts. Time can run faster, to watch NavIC's satellites
// trace their figure-eights over India.

const SPEEDS = [1, 120, 1200] as const;
const CORNER = { right: INSET.edge, bottom: INSET.edge, width: `${INSET.share * 100}%`, height: `${INSET.tall * 100}%` };

type Now = { lat: number; lon: number; alt: number; speed: number; up: boolean | null; elevation: number | null };

/** How many are above the visitor's horizon, and the numbers of the one that's picked. */
function reading(live: Live[], me: Wish["me"], selected: number | null, date: Date) {
    const observer = me && { latitude: me.lat * RAD, longitude: me.lon * RAD, height: 0 };
    let above = 0;
    let picked: Now | null = null;
    for (const l of live) {
        const w = whereAt(l.rec, date);
        if (!w) continue;
        const look = observer ? ecfToLookAngles(observer, w.ecf) : null;
        const up = look ? look.elevation > 0 : null;
        if (up) above++;
        if (l.sat.norad !== selected) continue;
        const far = Math.hypot(w.ecf.x, w.ecf.y, w.ecf.z);
        picked = { lat: Math.asin(w.ecf.z / far) / RAD, lon: Math.atan2(w.ecf.y, w.ecf.x) / RAD, alt: far - R_KM, speed: w.speed, up, elevation: look ? look.elevation / RAD : null };
    }
    return { above: observer ? above : null, picked };
}

export function SatellitesGlobe() {
    const mount = useRef<HTMLDivElement>(null);
    const [live, setLive] = useState<Live[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [selected, setSelected] = useState<number | null>(null);
    const [hidden, setHidden] = useState<Set<Category>>(new Set());
    const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
    const [zoom, setZoom] = useState<"ring" | "close">("ring");
    const [me, setMe] = useState<{ lat: number; lon: number; city: string | null } | null>(null);
    const [now, setNow] = useState<Now | null>(null);
    const [overhead, setOverhead] = useState<number | null>(null);
    const [nextPass, setNextPass] = useState<string | null>(null);
    const passFor = useRef<{ from: number; until: number } | null>(null); // the (simulated) times nextPass holds between
    const [passStale, setPassStale] = useState(0);
    const [youTapped, setYouTapped] = useState(false);
    const [close, setClose] = useState(false); // the picked one large, and the globe in the corner
    const [over, setOver] = useState<number | null>(null); // the one under the pointer
    const tag = useRef<HTMLSpanElement>(null);
    const state = useRef<Wish>({ selected, hidden, speed, zoom, me, close, simT: Date.now(), last: performance.now() });
    state.current.selected = selected;
    state.current.hidden = hidden;
    state.current.me = me;
    state.current.close = close;
    state.current.speed = speed;
    state.current.zoom = zoom;

    // The Earth's pictures, fetched while the orbits are, so it's there as
    // soon as the globe is (asked for as three.js will, so they're fetched once)
    useEffect(() => {
        for (const file of Object.values(EARTH_MAPS_HALF)) {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.src = `/arcade/${file}`;
        }
    }, []);

    // the orbits, and the visitor's rough location (for "above your horizon")
    useEffect(() => {
        fetch("/api/isro/satellites")
            .then((r) => (r.ok ? (r.json() as Promise<{ sats: Omm[] }>) : Promise.reject()))
            .then((d) => {
                const byId = new Map(d.sats.map((o) => [Number(o.NORAD_CAT_ID), o]));
                const out: Live[] = [];
                for (const sat of SATELLITES) {
                    const o = byId.get(sat.norad);
                    if (!o) continue;
                    try {
                        const rec = json2satrec(o as OMMJsonObject);
                        out.push({ sat, rec, periodMin: 1440 / Number(o.MEAN_MOTION) });
                    } catch {
                        /* skip one that won't parse */
                    }
                }
                setLive(out);
            })
            .catch(() => setFailed(true));
        fetch("/api/visitor-location")
            .then((r) => r.json())
            .then((d: { lat: number | null; lon: number | null; city: string | null }) => d.lat !== null && d.lon !== null && setMe({ lat: d.lat, lon: d.lon, city: d.city }))
            .catch(() => {});
    }, []);

    // the scene
    useEffect(() => {
        const el = mount.current;
        if (!el || !live) return;
        try {
            return buildSatellites(el, live, state, {
                pick(what) {
                    setSelected(typeof what === "number" ? what : null);
                    setYouTapped(what === "you");
                    if (typeof what !== "number") setClose(false);
                },
                hover(norad, x, y) {
                    setOver(norad);
                    if (tag.current) tag.current.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
                },
                tick(date) {
                    const { above, picked } = reading(live, state.current.me, state.current.selected, date);
                    setOverhead(above);
                    setNow(picked);
                    const held = passFor.current;
                    const t = date.getTime();
                    // (the clock has gone back, or that pass has been and gone)
                    if (held && (t < held.from - 1000 || (t > held.until && picked?.up === false))) {
                        passFor.current = null;
                        setPassStale((n) => n + 1);
                    }
                },
            });
        } catch {
            setFailed(true); // (no WebGL here)
        }
    }, [live]);

    // (no satellites, or no WebGL: nothing further down should wait for the globe)
    useEffect(() => {
        if (failed) sayGlobeIn();
    }, [failed]);

    // for a low satellite, when it next rises above 10° where the visitor is
    const sel = live?.find((l) => l.sat.norad === selected) ?? null;
    useEffect(() => {
        setNextPass(null);
        passFor.current = null;
    }, [sel, me]);
    useEffect(() => {
        if (!sel || !me || keepsPace(sel)) return;
        const id = window.setTimeout(() => {
            const observer = { latitude: me.lat * RAD, longitude: me.lon * RAD, height: 0 };
            const t0 = state.current.simT;
            for (let t = t0; t < t0 + 36 * 3600_000; t += 30_000) {
                const w = whereAt(sel.rec, new Date(t));
                if (w && ecfToLookAngles(observer, w.ecf).elevation > 10 * RAD) {
                    passFor.current = { from: t0, until: t };
                    setNextPass(t - t0 < 60_000 ? "overhead now" : `next above you ${new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(t))}`);
                    return;
                }
            }
            passFor.current = { from: t0, until: t0 + 3600_000 };
            setNextPass("not above you in the next day and a half");
        }, 50);
        return () => window.clearTimeout(id);
    }, [sel, me, passStale]);

    const hovered = live?.find((l) => l.sat.norad === over) ?? null;
    const counts = useMemo(() => {
        const c: Partial<Record<Category, number>> = {};
        live?.forEach((l) => (c[l.sat.category] = (c[l.sat.category] ?? 0) + 1));
        return c;
    }, [live]);
    const toggle = (c: Category) =>
        setHidden((h) => {
            const n = new Set(h);
            if (n.has(c)) n.delete(c);
            else n.add(c);
            return n;
        });

    return (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <div className="relative self-start overflow-hidden rounded-2xl border border-white/10 bg-black">
                <div ref={mount} data-live-globe className="h-[58vh] min-h-[380px] w-full cursor-grab active:cursor-grabbing md:h-[640px]" aria-label="India's satellites on a globe, live" role="img" />
                {(!live || failed) && (
                    <p className="absolute inset-0 flex items-center justify-center font-mono text-[11px] uppercase tracking-[0.25em] text-neutral-500">{failed ? "Couldn't load the satellites just now" : "Fetching India's satellites…"}</p>
                )}
                {live && !failed && (
                    <>
                        <div className="absolute left-3 top-3 flex gap-1.5">
                            {(["ring", "close"] as const).map((z) => (
                                <button key={z} type="button" onClick={() => setZoom(z)} className={`rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.15em] backdrop-blur ${zoom === z ? "border-teal-300/60 bg-teal-300/15 text-teal-100" : "border-white/15 bg-black/50 text-neutral-400 hover:text-white"}`}>
                                    {z === "ring" ? "Whole view" : "Close to Earth"}
                                </button>
                            ))}
                        </div>
                        <div className="absolute left-3 top-12 flex gap-1.5 sm:left-auto sm:right-3 sm:top-3">
                            {SPEEDS.map((sp) => (
                                <button key={sp} type="button" onClick={() => {
                                    setSpeed(sp);
                                    if (sp === 1) state.current.simT = Date.now(); // (live is now, however far ahead it had run)
                                }} className={`rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.15em] backdrop-blur ${speed === sp ? "border-amber-300/60 bg-amber-300/15 text-amber-100" : "border-white/15 bg-black/50 text-neutral-400 hover:text-white"}`}>
                                    {sp === 1 ? "Live" : `×${sp}`}
                                </button>
                            ))}
                        </div>
                        {/* the name of the one under the pointer, by it */}
                        <span ref={tag} aria-hidden className={`pointer-events-none absolute left-0 top-0 transition-opacity duration-150 ${over !== null && !close ? "opacity-100" : "opacity-0"}`}>
                            <span className="absolute left-3 top-[-2.1rem] whitespace-nowrap rounded-md border border-white/15 bg-black/80 px-2 py-1 text-xs font-medium text-white">{hovered?.sat.name}</span>
                        </span>
                        {/* the smaller view is a button: it changes places with the larger */}
                        {sel && (
                            <button type="button" onClick={() => setClose(!close)} style={CORNER} className="absolute rounded border border-white/25 transition-colors hover:border-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">
                                <span className="absolute left-2.5 top-2 text-left text-xs font-medium text-white [text-shadow:0_1px_6px_#000]">{close ? "The globe" : "Beside it"}</span>
                                <span className="sr-only">: show it larger</span>
                            </button>
                        )}
                        <p className={`pointer-events-none absolute bottom-3 left-3 text-xs text-neutral-200 [text-shadow:0_1px_5px_#000] ${sel ? "right-[40%]" : "right-3 text-center"}`}>
                            {speed === 1 ? "Live, right now." : `Time ×${speed}.`} {sel ? "Tap the small view to swap them" : "Drag to turn, scroll or pinch to zoom, tap a satellite"}
                        </p>
                    </>
                )}
            </div>

            <aside className="space-y-4">
                <div className="rounded-2xl border border-white/10 bg-neutral-950/70 p-4">
                    <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-400">
                        {live ? `${live.length} active satellites` : "Satellites"}
                        {overhead !== null && <span className="text-teal-200"> · {overhead} above {me?.city ?? "you"} now</span>}
                    </p>
                    <ul className="mt-3 space-y-1.5">
                        {(Object.keys(CATEGORY) as Category[])
                            .filter((c) => counts[c])
                            .map((c) => (
                                <li key={c}>
                                    <button type="button" onClick={() => toggle(c)} className={`flex w-full items-center gap-2.5 text-left text-sm transition-opacity ${hidden.has(c) ? "opacity-35" : ""}`}>
                                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CATEGORY[c].colour }} />
                                        <span className="flex-1 text-neutral-200">{CATEGORY[c].label}</span>
                                        <span className="font-mono text-xs text-neutral-500">{counts[c]}</span>
                                    </button>
                                </li>
                            ))}
                    </ul>
                    {me && (
                        <p className="mt-3 flex items-center gap-2.5 border-t border-white/[0.07] pt-3 text-sm text-neutral-200">
                            <span aria-hidden className="grid h-3 w-3 shrink-0 place-items-center rounded-full border-2 border-white">
                                <span className="h-1 w-1 rounded-full bg-white" />
                            </span>
                            You{me.city ? ` · ${me.city}` : ""}
                        </p>
                    )}
                    <p className="mt-3 text-[11px] leading-snug text-neutral-500">Tap a category to hide it. Orbits from CelesTrak, positions worked out live in your browser.</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-neutral-950/70 p-4">
                    {sel ? (
                        <>
                            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: CATEGORY[sel.sat.category].colour }}>
                                <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY[sel.sat.category].colour }} />
                                {CATEGORY[sel.sat.category].label}
                            </p>
                            <h3 className="font-display mt-1 text-lg font-bold text-white">{sel.sat.name}</h3>
                            <p className="mt-1 text-sm leading-relaxed text-neutral-300">{sel.sat.note ?? CATEGORY[sel.sat.category].about}</p>
                            <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">The close view shows a typical one of its kind, over the Earth where it is now.</p>
                            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                                {sel.sat.operator && (
                                    <>
                                        <dt className="text-neutral-500">Run by</dt>
                                        <dd className="text-neutral-200">{sel.sat.operator}</dd>
                                    </>
                                )}
                                <dt className="text-neutral-500">Launched</dt>
                                <dd className="text-neutral-200">
                                    {new Date(`${sel.sat.launched}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}, from {SITES[sel.sat.site]}
                                </dd>
                                <dt className="text-neutral-500">One orbit</dt>
                                <dd className="text-neutral-200">{keepsPace(sel) ? `${(sel.periodMin / 60).toFixed(1)} hours (it keeps pace with the Earth)` : `${Math.round(sel.periodMin)} minutes`}</dd>
                                {now && (
                                    <>
                                        <dt className="text-neutral-500">Now</dt>
                                        <dd className="text-neutral-200">
                                            {Math.round(now.alt).toLocaleString("en-US")} km up, {now.speed.toFixed(1)} km/s, over {Math.abs(now.lat).toFixed(1)}°{now.lat >= 0 ? "N" : "S"} {Math.abs(now.lon).toFixed(1)}°{now.lon >= 0 ? "E" : "W"}
                                        </dd>
                                    </>
                                )}
                                {now && now.up !== null && (
                                    <>
                                        <dt className="text-neutral-500">From you</dt>
                                        <dd className="text-neutral-200">
                                            {now.up ? `above your horizon, ${Math.round(now.elevation!)}° up` : "below your horizon"}
                                            {nextPass && !now.up ? ` · ${nextPass}` : ""}
                                        </dd>
                                    </>
                                )}
                            </dl>
                            <button type="button" onClick={() => (setSelected(null), setClose(false))} className="mt-3 font-mono text-[10px] uppercase tracking-[0.15em] text-neutral-500 hover:text-neutral-300">
                                Clear
                            </button>
                        </>
                    ) : youTapped && me ? (
                        <p className="text-sm leading-relaxed text-neutral-300">
                            That ring is you{me.city ? `, in ${me.city}` : ""}, placed roughly from your internet connection (nothing is stored). {overhead !== null ? `${overhead} of India's satellites are above your horizon right now.` : ""}
                        </p>
                    ) : (
                        <p className="text-sm leading-relaxed text-neutral-400">
                            Tap a satellite to see what it does. The cluster high over India is the geostationary fleet: communication, weather, and NavIC, whose tilted orbits trace the figure-eights drawn there (try ×1200). The fast ones close in are the Earth observers, sweeping pole to pole; the light behind each is the way it has just come.
                        </p>
                    )}
                </div>
            </aside>
        </div>
    );
}
