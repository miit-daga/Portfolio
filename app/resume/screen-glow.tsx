import type { Phosphor } from "./pdf-screen";

// The light the resume computer's screen throws: paper white, or the colour of
// its phosphor, and none when it's switched off.
//   Halo    into the dark behind the computer, and down onto what's under it
//   Bezel   on the case's frame, right round the glass

const LIGHT: Record<Phosphor, string> = { paper: "255,246,224", green: "74,222,128", amber: "251,176,36" };
type Glow = { phosphor: Phosphor; on: boolean };
const fades = (on: boolean) => `pointer-events-none absolute transition-opacity duration-700 ${on ? "opacity-100" : "opacity-0"}`;

export function Halo({ phosphor, on }: Glow) {
    const rgb = LIGHT[phosphor];
    return (
        <div aria-hidden className={`${fades(on)} -inset-x-[24%] -inset-y-[14%] -z-10`} style={{ background: `radial-gradient(closest-side, rgba(${rgb},0.3), rgba(${rgb},0.09) 62%, transparent)` }} />
    );
}

export function Bezel({ phosphor, on }: Glow) {
    const rgb = LIGHT[phosphor];
    return (
        <div
            aria-hidden
            className={`${fades(on)} inset-0 rounded-[inherit] mix-blend-soft-light`}
            style={{ boxShadow: `inset 0 0 26px 10px rgba(${rgb},0.95), 0 0 34px 8px rgba(${rgb},0.55)` }}
        />
    );
}
