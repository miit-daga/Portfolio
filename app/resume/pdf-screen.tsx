"use client";
import { useEffect, useRef, useState } from "react";
import { MarkLayer, useHits } from "./marks";
import { isHeading, linesOf, readingOf, type Item, type Line, type PageLink, type Reading } from "./reading";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";

// The resume, drawn by pdf.js onto canvases, so nothing of Drive's viewer
// (its pop-out button, its page bar) sits on top of it. Its links stay live
// as invisible anchors over their spots, and its text is there for screen
// readers. Words can be marked on it: what's being looked for, or what the MATCH
// disk found. If anything fails, it falls back to Drive's own preview.

export type Phosphor = "paper" | "green" | "amber";
export type Tube = "off" | "soft" | "full";

// How the page is dyed on each phosphor: the white page turns black and the
// ink glows, as on an old monochrome monitor. Plain paper keeps it as printed
const PHOSPHOR_FILTER: Record<Phosphor, string> = {
    paper: "",
    green: "invert(1) sepia(1) saturate(5) hue-rotate(75deg) brightness(1.05) contrast(1.1)",
    amber: "invert(1) sepia(1) saturate(4.5) hue-rotate(-12deg) brightness(1.05) contrast(1.1)",
};
// The glow bleeding off the text on a full-strength tube
const BLOOM: Record<Phosphor, string> = {
    paper: "",
    green: " drop-shadow(0 0 1.5px rgba(74,222,128,0.8))",
    amber: " drop-shadow(0 0 1.5px rgba(251,191,36,0.8))",
};
const FRINGE = " drop-shadow(0.7px 0 0 rgba(255,40,40,0.35)) drop-shadow(-0.7px 0 0 rgba(40,160,255,0.35))";

type Link = { left: number; top: number; width: number; height: number; url: string };
type Page = { width: number; height: number; links: Link[]; /** the PDF's own units to this page on screen */ t: number[] };
/** A heading found in the resume, and where it is on screen (px from the top of the scroll area). */
export type Section = { label: string; top: number };

/** Every line of the document, and how wide its pages are (in its own units). */
async function readLines(doc: PDFDocumentProxy) {
    const lines: Line[] = [];
    // (each page's links, for the drawing to place)
    const linked: PageLink[][] = [];
    let width = 595;
    for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n);
        width = page.getViewport({ scale: 1 }).width;
        const [content, notes] = await Promise.all([page.getTextContent(), page.getAnnotations({ intent: "display" })]);
        const words = content.items.filter((i): i is typeof i & Item => "str" in i);
        const links: PageLink[] = notes.filter((a: { subtype: string; url?: string }) => a.subtype === "Link" && a.url);
        lines.push(...linesOf(n - 1, words, links));
        linked.push(links);
    }
    return { lines, width, linked };
}

export function PdfScreen({
    src,
    fallback,
    phosphor,
    tube,
    zoom,
    jump,
    onReady,
    onSections,
    mark,
    at,
    onMarks,
    onReading,
}: {
    src: string;
    fallback: string;
    phosphor: Phosphor;
    tube: Tube;
    /** 1 fits the page to the screen's width */
    zoom: number;
    /** Scroll to this section; `n` changes for each request */
    jump: { label: string; n: number } | null;
    onReady: () => void;
    onSections: (s: Section[]) => void;
    /** Words to mark on it, and which of them (in reading order) is the one being looked at */
    mark: RegExp | null;
    at: number;
    onMarks: (count: number) => void;
    onReading: (r: Reading) => void;
}) {
    const wrapRef = useRef<HTMLDivElement>(null);
    const canvasRefs = useRef<(HTMLCanvasElement | null)[]>([]);
    const [pages, setPages] = useState<Page[]>([]);
    const [text, setText] = useState("");
    const [failed, setFailed] = useState(false);
    const [width, setWidth] = useState(0);
    const docRef = useRef<PDFDocumentProxy | null>(null);
    const linksRef = useRef<PageLink[][]>([]);
    const [lines, setLines] = useState<Line[]>([]);

    // Track the screen's width, so the page always fits it
    useEffect(() => {
        const el = wrapRef.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setWidth(Math.round(el.clientWidth)));
        ro.observe(el);
        setWidth(Math.round(el.clientWidth));
        return () => ro.disconnect();
    }, []);

    // Load the document once
    useEffect(() => {
        let cancelled = false;
        // (destroyed with the screen, or its worker and the parsed PDF stay for good)
        let loading: PDFDocumentLoadingTask | null = null;
        (async () => {
            try {
                const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
                pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
                if (cancelled) return;
                loading = pdfjs.getDocument({ url: src });
                const doc = await loading.promise;
                if (cancelled) return;
                docRef.current = doc;
                // The text, for screen readers and find-in-page tools
                const { lines, width, linked } = await readLines(doc);
                if (cancelled) return;
                linksRef.current = linked;
                setText(lines.map((l) => l.text).join("\n"));
                setLines(lines);
                try {
                    onReading(readingOf(lines, width));
                } catch {
                    /* laid out some other way: it can still be seen, and searched */
                }
                setPages(Array.from({ length: doc.numPages }, () => ({ width: 0, height: 0, links: [], t: [1, 0, 0, 1, 0, 0] })));
            } catch {
                if (!cancelled) setFailed(true);
            }
        })();
        return () => {
            cancelled = true;
            loading?.destroy().catch(() => {});
        };
    }, [src, onReading]);

    // Draw every page at the screen's width, sharp on high-density screens
    useEffect(() => {
        const doc = docRef.current;
        if (!doc || !width || !pages.length) return;
        let cancelled = false;
        let drawing: { cancel: () => void } | null = null;
        (async () => {
            try {
                const next: Page[] = [];
                const found: Section[] = [];
                let offset = 16; // the column's top padding
                const target = Math.round(Math.min(width - 24, 900) * zoom);
                for (let n = 1; n <= doc.numPages; n++) {
                    const page = await doc.getPage(n);
                    const base = page.getViewport({ scale: 1 });
                    const scale = target / base.width;
                    const vp = page.getViewport({ scale });
                    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
                    const canvas = canvasRefs.current[n - 1];
                    if (!canvas || cancelled) return;
                    canvas.width = Math.floor(vp.width * dpr);
                    canvas.height = Math.floor(vp.height * dpr);
                    canvas.style.width = `${vp.width}px`;
                    canvas.style.height = `${vp.height}px`;
                    const task = page.render({ canvas, viewport: page.getViewport({ scale: scale * dpr }) });
                    drawing = task;
                    await task.promise;
                    const links: Link[] = linksRef.current[n - 1]
                        .map((a) => {
                            // PDF space to the page on screen, by the viewport's transform
                            const [ta, tb, tc, td, te, tf] = vp.transform as number[];
                            const at = (x: number, y: number) => [ta * x + tc * y + te, tb * x + td * y + tf];
                            const [x1, y1] = at(a.rect[0], a.rect[1]);
                            const [x2, y2] = at(a.rect[2], a.rect[3]);
                            return { left: Math.min(x1, x2), top: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), url: a.url };
                        });
                    next.push({ width: vp.width, height: vp.height, links, t: vp.transform as number[] });
                    // The headings: whole lines in capitals
                    const [, , , td, , tf] = vp.transform as number[];
                    for (const l of lines) if (l.page === n - 1 && isHeading(l.text)) found.push({ label: l.text, top: offset + td * l.y + tf - 14 });
                    offset += vp.height + 16;
                }
                if (!cancelled) {
                    setPages(next);
                    sectionsRef.current = found.sort((a, b) => a.top - b.top);
                    onSections(sectionsRef.current);
                    onReady();
                }
            } catch {
                if (!cancelled) setFailed(true);
            }
        })();
        return () => {
            cancelled = true;
            // (a page can't be drawn twice at once: without this, resizing or
            // zooming mid-drawing failed the next one, and fell back to Drive)
            drawing?.cancel();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [width, pages.length, zoom]);

    // Scroll to a section when asked
    const lastJump = useRef(0);
    const sectionsRef = useRef<Section[]>([]);
    useEffect(() => {
        const el = wrapRef.current;
        if (!el || !jump || jump.n === lastJump.current) return;
        lastJump.current = jump.n;
        const hit = sectionsRef.current.find((s) => s.label === jump.label);
        if (hit) el.scrollTo({ top: Math.max(0, hit.top), behavior: "smooth" });
    }, [jump]);

    const hits = useHits(lines, mark, onMarks);

    if (failed) {
        return <iframe src={fallback} title="Miit Daga resume" className="absolute inset-0 block h-full w-full bg-white" onLoad={onReady} />;
    }

    const filter = `${PHOSPHOR_FILTER[phosphor]}${tube === "full" ? BLOOM[phosphor] + FRINGE : ""}`.trim() || "none";

    return (
        <div ref={wrapRef} className={`resume-scroll absolute inset-0 overflow-y-auto overscroll-contain ${zoom > 1 ? "overflow-x-auto" : "overflow-x-hidden"}`}>
            <div className="flex min-w-max flex-col items-center gap-4 px-3 py-4">
                {pages.map((p, i) => (
                    <div key={i} className="relative shadow-[0_0_24px_rgba(0,0,0,0.5)]" style={{ width: p.width || undefined, height: p.height || undefined }}>
                        <canvas
                            ref={(el) => {
                                canvasRefs.current[i] = el;
                            }}
                            aria-hidden
                            className="block transition-[filter] duration-500"
                            style={{ filter }}
                        />
                        {p.width > 0 && <MarkLayer hits={hits} page={i} t={p.t} at={at} phosphor={phosphor} />}
                        {p.links.map((l, k) => (
                            <a
                                key={k}
                                href={l.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={l.url}
                                className="absolute rounded-sm outline-none transition hover:bg-emerald-300/10 focus-visible:ring-2 focus-visible:ring-emerald-300/80"
                                style={{ left: l.left, top: l.top, width: l.width, height: l.height }}
                            />
                        ))}
                    </div>
                ))}
            </div>
            <div className="sr-only">{text}</div>
        </div>
    );
}
