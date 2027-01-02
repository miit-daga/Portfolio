"use client";
import { useEffect, useId, useRef, useState, type Ref } from "react";

// Finding a town by its name (Open-Meteo's list of places, after GeoNames). Only what's
// typed here is sent.

export type Town = { name: string; lat: number; lon: number; zone: string };
type Hit = { name: string; admin1?: string; country?: string; latitude: number; longitude: number; timezone?: string };
const WAIT_MS = 250;
const FIELD = "h-12 w-full rounded-lg border border-white/20 bg-black/60 px-3.5 text-base text-white placeholder:text-neutral-500 focus:border-amber-200 focus:outline-none";

const townOf = (h: Hit): Town[] => (h.timezone ? [{ name: [...new Set([h.name, h.admin1, h.country])].filter(Boolean).join(", "), lat: h.latitude, lon: h.longitude, zone: h.timezone }] : []);

async function find(name: string, signal: AbortSignal): Promise<Town[]> {
    const q = new URLSearchParams({ name, count: "5", language: "en", format: "json" });
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`, { signal });
    if (!r.ok) throw new Error(String(r.status));
    const { results }: { results?: Hit[] } = await r.json();
    return (results ?? []).flatMap(townOf);
}

function Found({ towns, onPick }: { towns: Town[]; onPick: (t: Town) => void }) {
    return (
        <ul aria-label="Places" className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-white/20 bg-neutral-950 shadow-[0_20px_40px_#000]">
            {towns.map((t) => (
                <li key={`${t.lat},${t.lon}`}>
                    <button type="button" onClick={() => onPick(t)} className="block w-full px-3.5 py-2.5 text-left text-[15px] text-neutral-100 hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-none">
                        {t.name}
                    </button>
                </li>
            ))}
        </ul>
    );
}

type Props = { label: string; town: Town | null; onPick: (t: Town | null) => void; field?: Ref<HTMLInputElement>; /** why one is needed, when it was asked for without */ missing?: string };

export function TownField({ label, town, onPick, field, missing = "" }: Props) {
    const id = useId();
    const [typed, setTyped] = useState("");
    const [hits, setHits] = useState<Town[]>([]);
    const [says, setSays] = useState("");
    const hitsFor = useRef(""); // the name they were found for
    useEffect(() => {
        const name = typed.trim();
        if (town || name.length < 2) return setHits([]);
        const stop = new AbortController();
        const wait = window.setTimeout(() => {
            find(name, stop.signal)
                .then((found) => {
                    hitsFor.current = name;
                    setHits(found);
                    setSays(found.length ? "" : "No place by that name. Try the nearest big town.");
                })
                .catch(() => stop.signal.aborted || setSays("The list of places isn't answering. Try again in a moment."));
        }, WAIT_MS);
        return () => {
            window.clearTimeout(wait);
            stop.abort();
        };
    }, [typed, town]);
    const pick = (t: Town) => {
        onPick(t);
        setTyped(t.name);
        setHits([]);
    };
    return (
        <div className="relative">
            <label htmlFor={id} className="text-sm text-neutral-300">
                {label}
            </label>
            <input
                ref={field}
                id={id}
                aria-invalid={!!missing}
                aria-describedby={`${id}-says`}
                value={typed}
                onChange={(e) => {
                    setTyped(e.target.value);
                    setSays("");
                    onPick(null);
                }}
                onKeyDown={(e) => {
                    // (not one found for what was typed a moment ago)
                    if (e.key !== "Enter" || !hits[0] || hitsFor.current !== typed.trim()) return;
                    e.preventDefault();
                    pick(hits[0]);
                }}
                autoComplete="off"
                placeholder="Start typing its name"
                className={`${FIELD} mt-1.5 aria-[invalid=true]:border-amber-200`}
            />
            {hits.length > 0 && <Found towns={hits} onPick={pick} />}
            <p id={`${id}-says`} role="status" className="mt-1 text-[13px] text-amber-200 empty:hidden">
                {says || missing}
            </p>
        </div>
    );
}
