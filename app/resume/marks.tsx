import { useEffect, useMemo, useRef, useState } from "react";
import { hitsOf, findPattern, type Line } from "./reading";
import type { Match } from "./match";
import type { Phosphor } from "./pdf-screen";

// What's marked on the resume, and the way along it: a word being looked for
// (6, or /), or the skills the MATCH disk found.
//   useMarks    what's marked, and which one is being looked at
//   MarkBar     the box at the top left of the screen: the word, and next and back
//   MarkLayer   the marks themselves, over a page of the PDF

export function useMarks() {
    const [finding, setFinding] = useState(false);
    const [query, setQuery] = useState("");
    const [matched, setMatched] = useState<Match | null>(null);
    const [at, setAt] = useState(0);
    const [count, setCount] = useState(0);
    const typed = useMemo(() => findPattern(query), [query]);
    const mark = finding ? typed : (matched?.mark ?? null);
    useEffect(() => setAt(0), [mark]);
    return {
        finding,
        query,
        setQuery,
        matched,
        matchMark: matched?.mark ?? null,
        mark,
        at,
        count,
        setCount,
        on: finding || !!matched,
        step: (d: number) => {
            if (count) setAt((a) => (a + d + count) % count);
        },
        find: () => {
            setMatched(null);
            setFinding(true);
        },
        show: (m: Match) => {
            setFinding(false);
            setMatched(m);
        },
        clear: () => {
            setFinding(false);
            setQuery("");
            setMatched(null);
        },
    };
}
type Marks = ReturnType<typeof useMarks>;

const ROUND = "h-6 w-6 rounded-full hover:bg-white/10 disabled:opacity-30";

export function MarkBar({ marks: m, onMatch }: { marks: Marks; onMatch: () => void }) {
    if (!m.on) return null;
    return (
        <div className="absolute left-3 top-3 z-10 flex items-center rounded-full border border-white/20 bg-black/85 pl-3.5 pr-1 font-mono text-xs text-neutral-200">
            {m.finding ? (
                <FindInput marks={m} />
            ) : (
                <button type="button" onClick={onMatch} className="py-1.5 hover:text-white">
                    {m.matched?.both.length} skills matched
                </button>
            )}
            <span className="min-w-14 px-2 text-center tabular-nums text-neutral-400" aria-live="polite">
                {m.mark && (m.count ? `${m.at + 1}/${m.count}` : "none")}
            </span>
            <button type="button" onClick={() => m.step(-1)} disabled={!m.count} aria-label="Previous" className={ROUND}>
                ↑
            </button>
            <button type="button" onClick={() => m.step(1)} disabled={!m.count} aria-label="Next" className={ROUND}>
                ↓
            </button>
            <button type="button" onClick={m.clear} aria-label="Clear the marks" className={ROUND}>
                ✕
            </button>
        </div>
    );
}

function FindInput({ marks: m }: { marks: Marks }) {
    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") m.step(e.shiftKey ? -1 : 1);
        else if (e.key === "Escape") m.clear();
        else return;
        e.preventDefault();
    };
    return (
        <input
            // (it's there because it was just asked for)
            autoFocus
            value={m.query}
            onChange={(e) => m.setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Find a word"
            aria-label="Find on the resume"
            autoComplete="off"
            spellCheck={false}
            className="w-36 bg-transparent py-1.5 text-white outline-none placeholder:text-neutral-500"
        />
    );
}

// How wide some words are, in letters like the resume's (their proportions are all that's used)
function measurer() {
    const g = document.createElement("canvas").getContext("2d");
    if (g) g.font = "20px Georgia, 'Times New Roman', serif";
    return (s: string) => g?.measureText(s).width ?? s.length;
}

/** Where the marked words are; `onCount` is told how many. */
export function useHits(lines: Line[], mark: RegExp | null, onCount?: (n: number) => void) {
    const hits = useMemo(() => (mark ? hitsOf(lines, mark, measurer()) : []), [lines, mark]);
    useEffect(() => {
        onCount?.(hits.length);
    }, [hits, onCount]);
    return hits;
}

// On paper as a highlighter marks; on a phosphor's black, as light
const INK = {
    paper: { all: "#fde047", now: "#fb923c", edge: "#c2410c", blend: "multiply" },
    glow: { all: "rgba(255,255,255,0.2)", now: "rgba(255,255,255,0.45)", edge: "#ffffff", blend: "screen" },
} as const;

/** One page's marks. `t` is the PDF's own units to the page on screen; the one being looked at scrolls into view. */
export function MarkLayer({ hits, page, t, at, phosphor }: { hits: ReturnType<typeof hitsOf>; page: number; t: number[]; at: number; phosphor: Phosphor }) {
    const now = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        // (braces: newer browsers hand back a promise, and an effect mustn't)
        now.current?.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    }, [hits, at]);
    const [ta, , , td, te, tf] = t;
    const ink = phosphor === "paper" ? INK.paper : INK.glow;
    const marks = hits.map((h, k) =>
        h.page !== page ? null : (
            <span
                key={k}
                ref={k === at ? now : undefined}
                aria-hidden
                className="pointer-events-none absolute rounded-[2px]"
                style={{
                    left: ta * h.x + te - 1.5,
                    top: td * h.y + tf - h.h * ta * 0.8,
                    width: h.w * ta + 3,
                    height: h.h * ta * 1.06,
                    background: k === at ? ink.now : ink.all,
                    mixBlendMode: ink.blend,
                    outline: k === at ? `1.5px solid ${ink.edge}` : undefined,
                }}
            />
        ),
    );
    return <>{marks}</>;
}
