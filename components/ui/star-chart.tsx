import { seeded } from "@/lib/seeded";
import { BLUE, INK, OCHRE } from "./ink";

// What's printed faintly under a paper's text: a corner of a star map, its curved
// grid, its stars by size, and a figure drawn between the brightest. A different
// corner of the sky for each `seed`.

const [W, H] = [440, 760];
const POLE = { x: W * 1.12, y: H * 1.06 }; // the grid turns about it, off the page

export function StarChart({ seed }: { seed: string }) {
    const rand = seeded(seed);
    const stars = Array.from({ length: 64 }, () => ({ x: rand() * W, y: rand() * H, r: 0.5 + rand() ** 5 * 2.6 }));
    const figure = [...stars].sort((a, b) => b.r - a.r).slice(0, 7).sort((a, b) => a.y - b.y);
    return (
        <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
            <g stroke={BLUE} strokeWidth="0.6" opacity="0.13">
                {Array.from({ length: 9 }, (_, i) => (
                    <circle key={i} cx={POLE.x} cy={POLE.y} r={90 + i * 108} />
                ))}
                {Array.from({ length: 13 }, (_, i) => {
                    const a = Math.PI + (i / 12) * (Math.PI / 2);
                    return <path key={i} d={`M${POLE.x + 90 * Math.cos(a)} ${POLE.y + 90 * Math.sin(a)}L${POLE.x + 960 * Math.cos(a)} ${POLE.y + 960 * Math.sin(a)}`} />;
                })}
            </g>
            <path d={`M${figure.map((s) => `${s.x.toFixed(1)} ${s.y.toFixed(1)}`).join("L")}`} stroke={OCHRE} strokeWidth="0.7" strokeDasharray="2 3" opacity="0.26" />
            <g fill={INK} opacity="0.3">
                {stars.map((s, i) => (
                    <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.r.toFixed(2)} />
                ))}
            </g>
        </svg>
    );
}
