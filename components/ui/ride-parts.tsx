import type { ReactNode } from "react";

// What the pages you're carried along have in common (app/dig, app/dot, app/up): the words
// at each stop, and the button that stops the ride and takes it up again.

export function Card({ first, children }: { first?: boolean; children: ReactNode }) {
    return <li className={`absolute inset-x-0 bottom-0 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 ${first ? "" : "invisible"}`}><div>{children}</div></li>;
}
export const NAME = "font-display text-[clamp(1.9rem,3.8vw,3.2rem)] font-bold leading-[1.02] tracking-tight";
/** Each page adds its own shade. */
export const SAYS = "mt-3 max-w-md text-[17px] leading-snug";
/** Each page adds its own colours. */
export const MAIN = "pointer-events-auto rounded-lg px-5 py-3 font-semibold text-black transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/** `top`: where it sits on a narrow screen. Marked data-stops, for lib/hand.ts. */
export function StopButton({ going, onStop, onGo, goOn, top = "top-[11.4rem]" }: { going: boolean; onStop: () => void; onGo: () => void; goOn: string; top?: string }) {
    return <button type="button" data-stops onClick={going ? onStop : onGo} className={`absolute left-5 ${top} rounded-lg border border-white/40 bg-black/70 px-4 py-2 text-sm font-medium transition-colors hover:border-white lg:bottom-6 lg:left-1/2 lg:top-auto lg:-translate-x-1/2 lg:px-5 lg:py-2.5`}>{going ? "Stop here" : goOn}</button>;
}
