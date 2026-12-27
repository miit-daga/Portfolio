"use client";
import { useImperativeHandle, useRef, type Ref } from "react";
import { airAt, pullAt, seesKm } from "@/lib/up";

// What it's like at this height, written straight to the page as it changes.

export type ReadingsHand = { show: (km: number) => void };
const whole = new Intl.NumberFormat("en-US");
export function sayHeight(km: number) {
    if (km < 1) return `${Math.round(km * 1000)} m`;
    return km < 100 ? `${km.toFixed(1)} km` : `${whole.format(km < 10_000 ? Math.round(km) : Math.round(km / 100) * 100)} km`;
}
function sayAir(left: number) {
    if (left < 1e-6) return "none to speak of";
    const n = left * 100;
    return n < 0.1 ? "under 0.1%" : `${n < 10 ? n.toFixed(1) : Math.round(n)}%`;
}
const ROWS = [["sees", "You can see"], ["air", "Air left above you"], ["cold", "Outside"], ["pull", "The Earth's pull"]] as const;

export function Readings({ ref }: { ref: Ref<ReadingsHand> }) {
    const box = useRef<HTMLDivElement>(null);
    const said = useRef<Record<string, string>>({});
    useImperativeHandle(ref, () => ({
        show(km) {
            const say = (name: string, text: string) => {
                if (said.current[name] === text) return;
                said.current[name] = text;
                const at = box.current?.querySelector(`[data-say="${name}"]`);
                if (at) at.textContent = text;
            };
            const { left, celsius } = airAt(km);
            say("km", sayHeight(km));
            say("sees", km > 60_000 ? "half the Earth" : `${whole.format(Math.round(seesKm(km)))} km, all round`);
            say("air", sayAir(left));
            // (minus with its own sign)
            say("cold", celsius === null ? "no air to be cold" : `${Math.round(celsius)} °C`.replace("-", "\u2212"));
            say("pull", `${pullAt(km) < 0.01 ? "under 1" : Math.round(pullAt(km) * 100)}% of the ground's`);
        },
    }), []);
    return (
        <div ref={box}>
            <p className="font-display text-[clamp(1.9rem,3.6vw,3.2rem)] font-bold leading-none tracking-tight tabular-nums"><span data-say="km">250 m</span></p>
            <p className="mt-1 text-[15px] text-neutral-100">up</p>
            <dl className="mt-3 flex gap-5 text-[15px] lg:mt-6 lg:block lg:space-y-2.5">
                {ROWS.map(([name, label]) => (
                    <div key={name} className={name === "sees" || name === "air" ? "" : "hidden lg:block"}>
                        <dt className="text-sm text-neutral-200">{label}</dt>
                        <dd data-say={name} className="font-semibold tabular-nums">&nbsp;</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
