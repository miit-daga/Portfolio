"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { STOPS } from "@/lib/up";
import { issNow } from "@/lib/iss";
import { describeLocation } from "@/lib/locate";

// What's passed on the way: each comes down from above, goes by, and drops away towards
// the ground. A picture is only fetched once its turn is near.

export type PassingHand = { show: (u: number) => void };

type Thing = { id: string; km: number; /** how far across the picture, from the middle, in half heights */ side: number; big: number; turn: number };
const THINGS: Thing[] = [
    { id: "jet", km: 11.3, side: 0.3, big: 0.72, turn: 4 },
    { id: "balloon", km: 41.4, side: 0.5, big: 0.4, turn: 0 },
    { id: "iss", km: 420, side: 0.36, big: 0.72, turn: -6 },
    { id: "hubble", km: 520, side: -0.12, big: 0.4, turn: 14 },
    { id: "gps", km: 20_200, side: 0.62, big: 0.5, turn: 0 },
];
const [ABOVE, UNDER] = [0.75, 1.1]; // of a stop: it's in sight from so far under it, to so far over it

/** Which stop's height, or between which two, something is at. */
function stepAt(km: number) {
    const i = Math.max(1, STOPS.findIndex((s) => s.km >= km));
    const [a, b] = [STOPS[i - 1].km, STOPS[i].km];
    return i - 1 + Math.log(km / a) / Math.log(b / a);
}
const AT = THINGS.map((t) => stepAt(t.km));

function place(el: HTMLElement, thing: Thing, over: number) {
    const seen = over > -ABOVE && over < UNDER;
    el.style.visibility = seen ? "visible" : "hidden";
    const im = el.firstElementChild as HTMLImageElement;
    if (over > -ABOVE - 1 && !im.src) im.src = `/up/${thing.id}.webp`;
    if (!seen) return;
    const [w, h] = [window.innerWidth, window.innerHeight];
    const narrow = Math.min(1, w / h);
    // (it hurries past, then sinks slowly)
    const y = over < 0 ? over * 1.7 - 0.12 : -0.12 + over * 0.52;
    const small = over < 0 ? 1 : 1 / (1 + over * 7);
    const x = thing.side * (0.35 + 0.65 * small) * (narrow < 1 ? narrow * 0.9 : 1);
    el.style.transform = `translate(${(w / 2 + (x * h) / 2).toFixed(1)}px,${(h / 2 + (y * h) / 2).toFixed(1)}px) translate(-50%,-50%) scale(${(thing.big * small * (0.55 + 0.45 * narrow)).toFixed(4)}) rotate(${thing.turn + over * 9}deg)`;
    el.style.opacity = Math.min(1, (UNDER - over) * 3).toFixed(2);
}

export function Passing({ ref }: { ref: Ref<PassingHand> }) {
    const box = useRef<HTMLDivElement>(null);
    useImperativeHandle(ref, () => ({
        show(u) {
            const all = box.current?.children;
            if (all) THINGS.forEach((t, i) => place(all[i] as HTMLElement, t, u - AT[i]));
        },
    }), []);
    return (
        <div ref={box} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            {THINGS.map((t) => (
                <div key={t.id} className="invisible absolute left-0 top-0 w-[56vh] will-change-transform">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img alt="" fetchPriority="high" className="h-auto w-full" />
                </div>
            ))}
        </div>
    );
}

/** Where the space station is just now, said once it's been asked. */
export function StationNow({ due }: { due: boolean }) {
    const [over, setOver] = useState("");
    useEffect(() => {
        if (due && !over) void issNow().then((f) => f && setOver(describeLocation(f.latitude, f.longitude)));
    }, [due, over]);
    return <p role="status" className="mt-2 min-h-[1.4rem] max-w-md text-[15px] font-medium text-sky-100">{over && `Right now it's ${over}.`}</p>;
}
