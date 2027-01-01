"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { findPattern, spotsOf, type Block, type Reading, type Run } from "./reading";

// The resume as ordinary text, for a phone, where the printed page is too small
// to read: the same words, worked out from the PDF itself (reading.ts), with
// its links to tap and a way to find a word. What the MATCH disk found is
// marked here too. The phone's own Back closes it.

type Mark = RegExp | null;

export function ReadButton({ className }: { className?: string }) {
    return (
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("resume-read"))} className={className}>
            Read
        </button>
    );
}

/** Whether it's open, and on the find box or not: opened by the button above, or by the computer to show something. */
export function useReadView() {
    const [open, setOpen] = useState<"text" | "find" | null>(null);
    useEffect(() => {
        const onRead = () => setOpen("text");
        window.addEventListener("resume-read", onRead);
        return () => window.removeEventListener("resume-read", onRead);
    }, []);
    const close = useCallback(() => setOpen(null), []);
    return { open, setOpen, close };
}

/** `ready`: the computer has finished with the PDF, so if there's no `reading` by then it couldn't be read. */
export function ReadView({ reading, ready, mark: matched, find, download, onClose }: { reading: Reading | null; ready: boolean; mark: Mark; find: boolean; download: string; onClose: () => void }) {
    const box = useRef<HTMLDivElement>(null);
    const [query, setQuery] = useState("");
    const typed = useMemo(() => findPattern(query), [query]);
    const mark = query.trim() ? typed : matched;
    const walk = useWalk(box, mark, reading);
    useOverlay(onClose);
    return createPortal(
        <div role="dialog" aria-modal="true" aria-label="Resume, as text" className="fixed inset-0 z-[80] flex flex-col bg-[#0b0d10] text-neutral-300">
            <div className="flex shrink-0 items-center gap-2 border-b border-white/10 px-4 py-3">
                <FindField query={query} setQuery={setQuery} focus={find} walk={mark ? walk : null} />
                <button type="button" onClick={onClose} className="h-10 shrink-0 rounded-full border border-white/15 px-4 text-sm text-neutral-200">
                    Close
                </button>
            </div>
            <div
                ref={box}
                className="flex-1 overflow-y-auto overscroll-contain px-5 pb-16 pt-6 [&_mark]:rounded-sm [&_mark]:bg-amber-300/30 [&_mark]:px-0.5 [&_mark]:text-amber-100 [&_mark[data-now]]:bg-amber-300 [&_mark[data-now]]:text-neutral-950"
            >
                <article className="mx-auto max-w-2xl text-base leading-relaxed">
                    {reading ? <ResumeText reading={reading} mark={mark} download={download} /> : <NotYet failed={ready} download={download} />}
                </article>
            </div>
        </div>,
        document.body,
    );
}

/** Over the page: it holds still behind, and Back or Escape closes this instead of leaving it. */
function useOverlay(onClose: () => void) {
    const close = useRef(onClose);
    close.current = onClose;
    useEffect(() => {
        const html = document.documentElement;
        const was = html.style.overflow;
        const from = document.activeElement as HTMLElement | null;
        let wentBack = false;
        const onPop = () => {
            wentBack = true;
            close.current();
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            e.stopImmediatePropagation();
            close.current();
        };
        html.style.overflow = "hidden";
        window.history.pushState(null, "", window.location.href);
        window.addEventListener("popstate", onPop);
        window.addEventListener("keydown", onKey, true);
        return () => {
            window.removeEventListener("popstate", onPop);
            window.removeEventListener("keydown", onKey, true);
            html.style.overflow = was;
            if (!wentBack) window.history.back();
            if (from?.isConnected) from.focus({ preventScroll: true });
        };
    }, []);
}

type Walk = { at: number; count: number; step: (d: number) => void };
/** From one marked word to the next. */
function useWalk(box: RefObject<HTMLDivElement | null>, mark: Mark, reading: Reading | null): Walk {
    const [at, setAt] = useState(0);
    const [count, setCount] = useState(0);
    useEffect(() => setAt(0), [mark]);
    useEffect(() => {
        const all = [...(box.current?.querySelectorAll("mark") ?? [])];
        setCount(all.length);
        all.forEach((m, i) => m.toggleAttribute("data-now", i === at));
        all[at]?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, [box, mark, at, reading]);
    return { at, count, step: (d) => count && setAt((a) => (a + d + count) % count) };
}

function FindField({ query, setQuery, focus, walk }: { query: string; setQuery: (q: string) => void; focus: boolean; walk: Walk | null }) {
    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        walk?.step(e.shiftKey ? -1 : 1);
    };
    return (
        <div className="flex h-10 min-w-0 flex-1 items-center rounded-full border border-white/15 bg-white/[0.04] pl-4 pr-1 focus-within:border-white/40">
            <input
                autoFocus={focus}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Find a word"
                aria-label="Find on the resume"
                enterKeyHint="search"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-neutral-500"
            />
            {walk && (
                <>
                    <span className="shrink-0 px-1 text-xs tabular-nums text-neutral-400" aria-live="polite">
                        {walk.count ? `${walk.at + 1} of ${walk.count}` : "None"}
                    </span>
                    <button type="button" onClick={() => walk.step(1)} disabled={!walk.count} aria-label="Next" className="grid h-8 w-8 shrink-0 place-items-center rounded-full disabled:opacity-30">
                        ↓
                    </button>
                </>
            )}
        </div>
    );
}

function NotYet({ failed, download }: { failed: boolean; download: string }) {
    if (!failed) return <p className="py-10 text-center">Opening the resume…</p>;
    return (
        <p className="py-10 text-center">
            The resume couldn&apos;t be read here.{" "}
            <a href={download} className="text-teal-300 underline">
                Download it
            </a>{" "}
            instead.
        </p>
    );
}

const target = (url?: string) => (url?.startsWith("http") ? "_blank" : undefined);

function ResumeText({ reading, mark, download }: { reading: Reading; mark: Mark; download: string }) {
    return (
        <>
            <h2 className="font-display text-3xl font-bold text-white">{marked(reading.name, mark)}</h2>
            <p className="mt-3 flex flex-wrap gap-2 text-sm">
                {reading.contact.map((c) => (
                    <a key={c.url} href={c.url} target={target(c.url)} rel="noopener noreferrer" className="rounded-full border border-white/15 px-3 py-1.5 text-neutral-200">
                        {marked(c.text.replace(/ - .*$/, ""), mark)}
                    </a>
                ))}
            </p>
            {reading.blocks.map((b, i) => (
                <Piece key={i} block={b} mark={mark} />
            ))}
            <a href={download} className="mt-10 inline-flex rounded-full bg-teal-400 px-5 py-2.5 text-sm font-semibold text-neutral-950">
                Download PDF
            </a>
        </>
    );
}

function Piece({ block: b, mark }: { block: Block; mark: Mark }) {
    if (b.kind === "heading") return <h3 className="font-display mt-10 border-b border-white/10 pb-2 text-xl font-bold text-teal-200">{marked(b.text[0] + b.text.slice(1).toLowerCase(), mark)}</h3>;
    if (b.kind === "entry")
        return (
            <div className={b.first ? "mt-6" : "mt-0.5"}>
                <p className={b.first ? "text-lg font-semibold leading-snug text-white" : "leading-snug"}>
                    <Words runs={b.runs} mark={mark} />
                </p>
                {b.right && <p className="text-sm text-neutral-500">{marked(b.right.replace(" - ", " to "), mark)}</p>}
            </div>
        );
    if (b.kind === "pair")
        return (
            <p className="mt-4">
                <span className="block text-sm text-neutral-500">{marked(b.label, mark)}</span>
                <Words runs={b.runs} mark={mark} />
            </p>
        );
    return (
        <p className="relative mt-2.5 pl-5">
            <span aria-hidden className="absolute left-1 top-[0.7em] h-1 w-1 rounded-full bg-neutral-500" />
            <Words runs={b.runs} mark={mark} />
        </p>
    );
}

function Words({ runs, mark }: { runs: Run[]; mark: Mark }) {
    const words = runs.map((r, i) => {
        if (r.url)
            return (
                <span key={i}>
                    <a href={r.url} target={target(r.url)} rel="noopener noreferrer" className="break-words text-teal-300 underline decoration-teal-300/40 underline-offset-4">
                        {marked(r.text.trim().replace(/^\[|\]$/g, ""), mark)}
                    </a>
                    {/\s$/.test(r.text) && " "}
                </span>
            );
        const Tag = r.bold ? "strong" : "span";
        return (
            <Tag key={i} className={r.bold ? "font-semibold text-white" : undefined}>
                {marked(r.text, mark)}
            </Tag>
        );
    });
    return <>{words}</>;
}

/** The text, with what the pattern finds marked in it. */
function marked(text: string, mark: Mark): ReactNode[] {
    const out: ReactNode[] = [];
    let at = 0;
    for (const spot of mark ? spotsOf(text, mark) : []) {
        out.push(text.slice(at, spot.from), <mark key={spot.from}>{spot.text}</mark>);
        at = spot.to;
    }
    return [...out, text.slice(at)];
}
