"use client";
import { useImperativeHandle, useRef, type Ref } from "react";
import { RADIUS, THROUGH, conditions, secondsAt, speedAt, CORE_KM, INNER_CORE_KM } from "@/lib/dig";
import { gsap } from "@/lib/motion";

// What it's like at this depth: written straight to the page as it changes, sixty times a
// second, without the rest of it being gone over.

export type GaugesHand = {
    show: (km: number, sea: boolean) => void;
    /** how far the two waves of a knock have got; null when there's none */
    knock: (push: number | null, shake: number | null) => void;
    /** what someone weighs at home, in kg, to say it in that */
    weigh: (kg: number | null) => void;
};

const whole = new Intl.NumberFormat("en-US");
const AIR_GPA = 0.000101325;
/** To as many figures as mean anything. */
const round = (n: number, figures = 2) => {
    const by = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - figures + 1);
    return Math.round(n / by) * by;
};
export function sayKm(km: number) {
    if (km < 1) return `${Math.round(km * 1000)} m`;
    return km < 100 ? `${km.toFixed(1)} km` : `${whole.format(Math.round(km))} km`;
}
function sayPressure(gpa: number) {
    const airs = 1 + gpa / AIR_GPA;
    if (airs < 1.5) return "just the air's";
    return airs < 1e6 ? `${whole.format(round(airs))} × the air's` : `${(airs / 1e6).toFixed(1)} million × the air's`;
}
export const sayClock = (s: number) => `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, "0")} s`;

const WIDE = 100;
const dot = (km: number) => WIDE / 2 + ((km - RADIUS) / RADIUS) * (WIDE / 2 - 3);
const ring = (deep: number) => ((RADIUS - deep) / RADIUS) * (WIDE / 2 - 3);

const ROWS = [["heat", "Heat, about"], ["press", "Pressure"], ["weight", "You'd weigh"], ["fall", "If you'd jumped"]] as const;

export function Gauges({ ref }: { ref: Ref<GaugesHand> }) {
    const box = useRef<HTMLDivElement>(null);
    const said = useRef<Record<string, string>>({});
    const home = useRef<number | null>(null);
    useImperativeHandle(ref, () => ({
        show(km, sea) {
            const el = box.current;
            if (!el) return;
            const say = (name: string, text: string) => {
                if (said.current[name] === text) return;
                said.current[name] = text;
                const at = el.querySelector(`[data-say="${name}"]`);
                if (at) at.textContent = text;
            };
            const { celsius, gpa, pull } = conditions(km, sea);
            const up = km > RADIUS;
            say("km", sayKm(up ? THROUGH - km : km));
            say("way", up ? (km > THROUGH - 0.0005 ? "to go" : "to the way out") : "down");
            say("heat", `${whole.format(celsius < 300 ? Math.round(celsius) : round(celsius))} °C`);
            say("press", sayPressure(gpa));
            const share = pull / conditions(0).pull;
            say("weight", home.current ? `${(home.current * share).toFixed(1)} kg` : `${Math.round(share * 100)}% of now`);
            say("fall", `${sayClock(secondsAt(km))}, ${whole.format(round(speedAt(km) * 3.6))} km/h`);
            el.querySelector("[data-dot]")?.setAttribute("cy", dot(km).toFixed(2));
            el.querySelector("[data-dug]")?.setAttribute("y2", dot(km).toFixed(2));
        },
        weigh: (kg) => void (home.current = kg),
        knock(push, shake) {
            const el = box.current;
            if (!el) return;
            gsap.to(el.querySelector("[data-waves]"), { autoAlpha: push === null ? 0 : 1, duration: 0.4 });
            for (const [name, km] of [["push", push], ["shake", shake]] as const) if (km !== null) el.querySelector(`[data-wave="${name}"]`)?.setAttribute("y2", dot(km).toFixed(2));
        },
    }), []);
    return (
        <div ref={box} className="flex items-start gap-5 lg:w-[17rem] lg:flex-col lg:gap-6">
            <svg aria-hidden viewBox={`0 0 ${WIDE} ${WIDE}`} className="h-20 w-20 shrink-0 lg:h-32 lg:w-32">
                {([[0, "#5b4a3a"], [40, "#7c3a1c"], [CORE_KM, "#e08a2e"], [INNER_CORE_KM, "#ffe2a3"]] as const).map(([deep, fill]) => <circle key={deep} cx={WIDE / 2} cy={WIDE / 2} r={ring(deep)} fill={fill} />)}
                <line data-dug x1={WIDE / 2} x2={WIDE / 2} y1={dot(0)} y2={dot(0)} stroke="#0b0806" strokeWidth="2.4" />
                <g data-waves className="invisible" strokeWidth="3.4" strokeLinecap="round">
                    <line data-wave="push" x1={WIDE / 2 - 5} x2={WIDE / 2 - 5} y1={dot(0)} y2={dot(0)} stroke="#fff" />
                    <line data-wave="shake" x1={WIDE / 2 + 5} x2={WIDE / 2 + 5} y1={dot(0)} y2={dot(0)} stroke="#38bdf8" strokeDasharray="1 5" />
                </g>
                <circle data-dot cx={WIDE / 2} cy={dot(0)} r="4" fill="#fff" stroke="#0b0806" strokeWidth="1.6" />
            </svg>
            <div className="min-w-0">
                <p className="font-display text-[clamp(1.9rem,3.6vw,3.2rem)] font-bold leading-none tracking-tight tabular-nums"><span data-say="km">0 m</span></p>
                <p data-say="way" className="mt-1 text-[15px] text-neutral-200">down</p>
                <dl className="mt-3 flex gap-5 text-[15px] lg:mt-6 lg:block lg:space-y-2.5">
                    {ROWS.map(([name, label]) => (
                        <div key={name} className={name === "heat" || name === "weight" ? "" : "hidden lg:block"}>
                            <dt className="text-sm text-neutral-100 lg:text-neutral-300">{label}</dt>
                            <dd data-say={name} className="font-semibold tabular-nums">&nbsp;</dd>
                        </div>
                    ))}
                </dl>
            </div>
        </div>
    );
}
