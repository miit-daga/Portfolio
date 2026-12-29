import type { Merge } from "@/constants/upstream";
import { UPSTREAM_PROJECTS } from "@/constants/upstream";
import { cn } from "@/lib/utils";
import { CLOSE_UPS, ORDER, branch, dotsOf, leaveAt, mergeAt, type Fit } from "./layout";

// The graph itself: a line for each project, and Miit's branches leaving it and joining back
// in. As it's drawn here it's whole; what only the film shows is marked data-only, and hidden.

type Pick = { picked: number; onPick: (pr: number) => void };

/** The number, and the round mark where it's merged: pressed, they show what it changed. */
function Mark({ merge, i, fit, picked, onPick }: { merge: Merge; i: number; fit: Fit } & Pick) {
    const [from, to, on] = [leaveAt(i), mergeAt(i), picked === merge.pr];
    // (on a phone two in a row would run into each other: the second stands a little to the right)
    const beside = i > 0 && ORDER[i - 1].project === merge.project;
    return (
        <button
            type="button"
            aria-pressed={on}
            aria-label={`${merge.project} pull request ${merge.pr}`}
            onClick={() => onPick(merge.pr)}
            className="group absolute z-[5] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]"
            style={{ left: `${from}%`, width: `calc(${to - from}% + 14px)`, top: fit.LINE - 14, height: fit.DIP + 50 }}
        >
            {/* his commit, at the bottom of the branch */}
            <span aria-hidden data-commit={i} className="absolute -ml-[5px] -mt-[5px] h-2.5 w-2.5 rounded-full bg-[rgb(var(--accent-rgb))]" style={{ left: "calc((100% - 14px) / 2)", top: fit.DIP + 14 }} />
            <span aria-hidden data-land={i} className="absolute" style={{ left: "calc(100% - 14px)", top: 14 }}>
                <span className={cn("absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[rgb(var(--accent-rgb))] transition-[width,height,background-color,box-shadow] duration-200", on ? "h-5 w-5 bg-[rgb(var(--accent-rgb))] shadow-[0_0_14px_rgba(var(--accent-rgb),0.7)]" : "h-4 w-4 bg-neutral-950 group-hover:bg-[rgba(var(--accent-rgb),0.45)]")} />
            </span>
            <span data-number={i} className={cn("absolute", beside && "max-sm:ml-10", ORDER[i + 1]?.project === merge.project && "max-sm:ml-2")} style={{ left: "calc((100% - 14px) / 2)", top: fit.DIP + 25 }}>
                <span className={cn("absolute -translate-x-1/2 rounded-full border px-2.5 py-1 font-mono text-xs font-medium leading-none transition-colors", on ? "border-[rgb(var(--accent-rgb))] bg-[rgb(var(--accent-rgb))] text-neutral-950" : "border-[rgba(var(--accent-rgb),0.6)] bg-[rgba(var(--accent-rgb),0.12)] text-white group-hover:bg-[rgba(var(--accent-rgb),0.35)]")}>#{merge.pr}</span>
            </span>
        </button>
    );
}

const SPARKS = 14;
/** What the film has besides: the break in the line, and what flies as it's mended. */
function Effects({ i, fit }: { i: number; fit: Fit }) {
    const at = { left: `${mergeAt(i)}%`, top: fit.LINE };
    return (
        <span aria-hidden data-only className="pointer-events-none hidden">
            <span data-fault={i} className="absolute -mt-[2px] h-1" style={{ left: `${leaveAt(i)}%`, width: `${mergeAt(i) - leaveAt(i)}%`, top: fit.LINE, background: "repeating-linear-gradient(90deg,#ff4d3d 0 5px,#0a0a0a 5px 9px)", boxShadow: "0 0 14px rgba(255,77,61,0.75)" }} />
            <span data-ring={i} className="absolute -ml-3 -mt-3 h-6 w-6 rounded-full border border-[rgb(var(--accent-rgb))]" style={at} />
            <span className="absolute" style={at}>
                {Array.from({ length: SPARKS }, (_, n) => <span key={n} data-spark={i} className="absolute -ml-[2px] -mt-[2px] h-1 w-1 rounded-full bg-white shadow-[0_0_6px_1px_rgba(var(--accent-rgb),0.9)]" />)}
            </span>
        </span>
    );
}

function Line({ name, next, fit }: { name: string; next?: string; fit: Fit }) {
    const top = fit.LINE;
    const first = ORDER.findIndex((u) => u.project === name);
    return (
        <>
            {/* the project's own line, with other people's commits on it */}
            <span aria-hidden data-line className="absolute left-[4%] right-[4%] h-0.5 -translate-y-1/2 bg-gradient-to-r from-white/10 via-white/45 to-white/45" style={{ top }} />
            {dotsOf(name).map((x) => <span key={x} aria-hidden data-dot={x} className="absolute z-10 -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full bg-neutral-400" style={{ left: `${x}%`, top }} />)}
            {/* from his first merge on, it carries his colour */}
            <span aria-hidden data-mine className="absolute right-[4%] h-[3px] -translate-y-1/2 rounded-full bg-[rgb(var(--accent-rgb))] shadow-[0_0_10px_rgba(var(--accent-rgb),0.6)]" style={{ top, left: `${mergeAt(first)}%` }} />
            {/* the light that runs along it, in the film */}
            <span aria-hidden data-only className="pointer-events-none hidden">
                <span data-light className="absolute -ml-1 -mt-1 h-2 w-2 rounded-full bg-white shadow-[0_0_16px_5px_rgba(255,255,255,0.65)]" style={{ top }}><span data-tail className="absolute right-1/2 top-1/2 h-0.5 w-20 -translate-y-1/2 bg-gradient-to-l from-white to-transparent" /></span>
            </span>
            <span aria-hidden className="absolute right-[4%] h-2 w-2 -translate-y-1/2 rotate-45 border-r-2 border-t-2 border-white/45" style={{ top }} />
            {next && <span data-name className="absolute right-[4%] hidden font-mono text-[11px] text-neutral-300 sm:block" style={{ top: top - 28 }}>next: {next}</span>}
        </>
    );
}

export function Graph({ fit, ...pick }: { fit: Fit } & Pick) {
    return <>{UPSTREAM_PROJECTS.map((project) => (
        <div key={project.name} data-row={project.name} className="relative" style={{ height: fit.ROW }}>
            <p data-name className="absolute left-[4%] right-[4%] top-0 flex flex-wrap items-baseline gap-x-3">
                <span className="font-display text-lg font-bold text-white">{project.name}</span>
                <span className="text-xs text-neutral-400 sm:text-sm">{project.about}</span>
            </p>
            <Line name={project.name} next={project.next} fit={fit} />
            {ORDER.map((merge, i) => merge.project === project.name && (
                <div key={merge.pr}>
                    <svg data-branch={i} aria-hidden viewBox={`0 0 100 ${fit.DIP}`} preserveAspectRatio="none" className="absolute overflow-visible" style={{ left: `${leaveAt(i)}%`, width: `${mergeAt(i) - leaveAt(i)}%`, top: fit.LINE, height: fit.DIP }}>
                        <path d={branch(fit.DIP)} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={pick.picked === merge.pr ? 4 : 3} className="transition-[stroke] duration-200" stroke={pick.picked === merge.pr ? "rgb(var(--accent-rgb))" : "rgba(var(--accent-rgb),0.6)"} />
                    </svg>
                    {CLOSE_UPS.includes(merge) && <Effects i={i} fit={fit} />}
                    <Mark merge={merge} i={i} fit={fit} {...pick} />
                </div>
            ))}
        </div>
    ))}</>;
}
