import { DISPLAY } from "./props";

// The light the display throws on what's around it, in the terminal's own
// colour (`theme` changes it): into the dark behind it, and down onto the desk;
// brighter for a moment while a command runs. In the scene's design units.

type Light = { tint: string; on: boolean; busy: boolean };
const FADES = "pointer-events-none absolute transition-opacity duration-700";
const level = ({ on, busy }: Light) => {
    if (!on) return 0;
    return busy ? 1 : 0.72;
};
const soft = (tint: string, percent: number) => `color-mix(in srgb, ${tint} ${percent}%, transparent)`;

/** Behind the display: a halo round it. */
export function Halo(light: Light) {
    return (
        <div
            aria-hidden
            className={FADES}
            style={{ left: DISPLAY.x - 190, top: DISPLAY.y - 130, width: DISPLAY.w + 380, height: DISPLAY.h + 300, opacity: level(light), background: `radial-gradient(closest-side, ${soft(light.tint, 34)}, ${soft(light.tint, 11)} 60%, transparent)` }}
        />
    );
}

/** On the desk's top, in front of the display: a pool of light under what lies there, or (`over`) the shine it leaves on it. */
export function DeskPool({ over = false, ...light }: Light & { over?: boolean }) {
    return (
        <div
            aria-hidden
            className={`${FADES} ${over ? "mix-blend-soft-light" : ""}`}
            style={{ left: "14%", top: 0, width: "72%", height: "100%", opacity: level(light), background: `radial-gradient(60% 95% at 50% 0%, ${soft(light.tint, over ? 90 : 42)}, ${soft(light.tint, over ? 30 : 10)} 60%, transparent)` }}
        />
    );
}
