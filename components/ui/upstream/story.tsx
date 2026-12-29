import { IconPlayerPause, IconPlayerPlay, IconPlayerTrackNext } from "@tabler/icons-react";
import { UPSTREAM_PROJECTS, type Merge } from "@/constants/upstream";
import { cn } from "@/lib/utils";
import { CLOSE_UPS, rowOf } from "./layout";

// What's said while the film is on: whose project, what was wrong, and what came out before
// and after. All of them are here from the start, one over the other; film.ts shows each in
// its turn. Whoever has it read out gets the panel below instead, which has it all.

const Result = ({ merge, after }: { merge: Merge; after: boolean }) => (
    <div {...{ [after ? "data-after" : "data-before"]: true }} className={cn("rounded-2xl border px-4 py-3.5 [grid-area:1/1] sm:px-6 sm:py-5", after ? "border-emerald-400/50 bg-[#06170f] text-emerald-100" : "border-rose-400/50 bg-[#1d090c] text-rose-100")}>
        <p className={cn("text-sm font-semibold", after ? "text-emerald-300" : "text-rose-300")}>{after ? "After" : "Before"}</p>
        <p className="mt-1.5 font-mono text-[13px] leading-relaxed [overflow-wrap:anywhere] sm:text-base lg:text-lg">
            {merge.code?.map((line) => <span key={line} className="block text-neutral-400">{line}</span>)}
            {after ? merge.after : merge.before}
        </p>
    </div>
);

function Story({ merge }: { merge: Merge }) {
    return (
        <div data-story className="invisible absolute inset-0 px-[4%] pt-14">
            <p data-who className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-display text-2xl font-bold text-white sm:text-3xl">{merge.project}</span>
                <span className="text-sm text-neutral-300 sm:text-base">{UPSTREAM_PROJECTS[rowOf(merge.project)].about}</span>
            </p>
            {/* (between the two, the graph) */}
            <div className="absolute inset-x-[4%] top-[18.5rem] sm:top-[21.5rem] lg:top-[24.5rem]">
                <p className="max-w-3xl font-display text-[1.35rem] font-bold leading-[1.15] tracking-tight text-white sm:text-3xl lg:text-4xl">
                    {merge.fix.split(" ").map((word, n) => <span key={n}><span data-word className="inline-block">{word}</span> </span>)}
                </p>
                <div data-box className="mt-4 grid sm:mt-6"><Result merge={merge} after={false} /><Result merge={merge} after /></div>
            </div>
        </div>
    );
}

const PRESS = "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";
export type Controls = { playing: boolean; onPlay: () => void; onSkip: () => void; onJump: (story: number) => void };

export function Stories({ playing, onPlay, onSkip, onJump }: Controls) {
    return (
        <div data-stories className="absolute inset-0 overflow-hidden">
            <div aria-hidden>
                <div data-wrong className="absolute inset-0 opacity-0" style={{ background: "radial-gradient(60% 55% at 50% 27%, rgba(255,60,45,0.2), transparent 75%)" }} />
                <div data-right className="absolute inset-0 opacity-0" style={{ background: "radial-gradient(75% 65% at 50% 27%, rgba(var(--accent-rgb),0.42), transparent 75%)" }} />
                {CLOSE_UPS.map((merge) => <Story key={merge.pr} merge={merge} />)}
            </div>
            <div className="absolute inset-x-[4%] top-1 flex items-center gap-2">
                <div className="flex flex-1 gap-1 sm:gap-1.5">
                    {CLOSE_UPS.map((merge, n) => (
                        <button key={merge.pr} type="button" onClick={() => onJump(n)} aria-label={`Show ${merge.project} pull request ${merge.pr}`} className="group h-10 flex-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                            <span className="block h-1 overflow-hidden rounded-full bg-white/20 transition-colors group-hover:bg-white/40"><span data-bar className="block h-full origin-left scale-x-0 rounded-full bg-white" /></span>
                        </button>
                    ))}
                </div>
                <button type="button" onClick={onPlay} aria-label={playing ? "Pause" : "Play"} className={PRESS}>{playing ? <IconPlayerPause className="h-4 w-4" aria-hidden /> : <IconPlayerPlay className="h-4 w-4" aria-hidden />}<span className="max-sm:hidden">{playing ? "Pause" : "Play"}</span></button>
                <button type="button" onClick={onSkip} aria-label="Skip to the whole graph" className={PRESS}><IconPlayerTrackNext className="h-4 w-4" aria-hidden /><span className="max-sm:hidden">Skip</span></button>
            </div>
        </div>
    );
}
