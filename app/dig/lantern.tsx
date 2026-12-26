import type { Ref } from "react";

/** The lantern that's the pointer on this page: lamp.ts moves it, and its flame is the point. */
export function Lantern({ ref }: { ref: Ref<HTMLDivElement> }) {
    return (
        <div ref={ref} aria-hidden className="pointer-events-none absolute left-0 top-0 z-20 opacity-0 transition-opacity duration-150">
            <svg viewBox="0 0 48 84" className="absolute -left-6 -top-[50px] h-[84px] w-12 overflow-visible">
                <defs>
                    <linearGradient id="lantern-metal" x1="0" x2="1"><stop offset="0" stopColor="#3b2a16" /><stop offset=".3" stopColor="#d9a653" /><stop offset=".48" stopColor="#fff0c4" /><stop offset=".62" stopColor="#b57f34" /><stop offset="1" stopColor="#2c1e0f" /></linearGradient>
                    <radialGradient id="lantern-glass" cy=".55"><stop offset="0" stopColor="#fff6d8" stopOpacity=".95" /><stop offset=".45" stopColor="#ffc45e" stopOpacity=".55" /><stop offset="1" stopColor="#ff9d2e" stopOpacity=".16" /></radialGradient>
                    <radialGradient id="lantern-glow"><stop offset="0" stopColor="#ffd58a" stopOpacity=".55" /><stop offset="1" stopColor="#ffb347" stopOpacity="0" /></radialGradient>
                </defs>
                <circle cx="24" cy="50" r="44" fill="url(#lantern-glow)" />
                <path d="M9 40C6 14 14 4 24 4s18 10 15 36" fill="none" stroke="url(#lantern-metal)" strokeWidth="1.8" />
                <circle cx="24" cy="4" r="3.2" fill="none" stroke="#d9a653" strokeWidth="1.8" />
                <path d="M19 17h10l1.5 6H17.5zM14 29l4-6h12l4 6z" fill="url(#lantern-metal)" />
                <path d="M15 29h18c5 8 5 26 0 35H15c-5-9-5-27 0-35z" fill="url(#lantern-glass)" stroke="#ffe3a8" strokeOpacity=".45" strokeWidth=".8" />
                <path d="M24 39c5 6 6 10 5 14-1 4-9 4-10 0-1-4 1-8 5-14z" fill="#ffb02e" />
                <path d="M24 45c2.5 3 3 5.5 2.5 8-.6 2-4.4 2-5 0-.5-2.5 0-5 2.5-8z" fill="#fffbe8" />
                <path d="M10.5 34v26M37.5 34v26" stroke="url(#lantern-metal)" strokeWidth="1.6" />
                <path d="M9 32h30v3H9zM10 62h28v4H10zM12 66h24l3 12H9z" fill="url(#lantern-metal)" />
                <path d="M7 78h34v3.5H7z" fill="#5d421f" />
            </svg>
        </div>
    );
}
