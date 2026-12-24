// The resume's words, worked out from the PDF itself (pdf-screen.tsx reads it),
// so there's no second copy to keep up to date: its lines and where they are on
// the page, for finding things on it, and its headings, entries and bullets, for
// reading it as ordinary text on a phone (read-view.tsx).

type Span = { str: string; x: number; w: number; h: number; font: string; url?: string; from: number };
export type Line = { page: number; y: number; text: string; spans: Span[] };

export type Run = { text: string; bold?: boolean; url?: string };
export type Block =
    | { kind: "heading"; text: string }
    | { kind: "entry"; runs: Run[]; right?: string; first: boolean }
    | { kind: "bullet"; runs: Run[] }
    | { kind: "pair"; label: string; runs: Run[] };
export type Reading = { name: string; contact: Run[]; blocks: Block[]; lines: Line[] };

/** A piece of text as pdf.js gives it: `transform` ends with where it is, across and up. */
export type Item = { str: string; width: number; height: number; fontName: string; transform: number[] };
/** A link on the page: `rect` is left, foot, right and top. */
export type PageLink = { url: string; rect: number[] };

/** Where a pattern is found in some text (never an empty match). */
export function spotsOf(text: string, pattern: RegExp) {
    return [...text.matchAll(pattern)].map((m) => ({ text: m[0], from: m.index ?? 0, to: (m.index ?? 0) + m[0].length })).filter((s) => s.text);
}

/** A section heading: a whole line in capitals, words and "&" only. */
export const isHeading = (line: string) => /^[A-Z][A-Z &]{3,}[A-Z]$/.test(line) && line.replace(/[^A-Z]/g, "").length >= 5;

const BULLET = /^[•·▪]$/;
/** The space that belongs between two pieces of text, if any: none before what closes or follows on, or after what opens. */
const gapBetween = (before: string, after: string) => (before && !/[\s([]$/.test(before) && !/^[\s,.:;)\]]/.test(after) ? " " : "");

/** The page's text gathered into rows, top to bottom, each left to right. */
function rowsOf(items: Item[]) {
    const rows: { y: number; items: Item[] }[] = [];
    for (const it of items) {
        if (!it.str.trim()) continue;
        const y = it.transform[5];
        // (a symbol from another font can sit a hair off its line)
        const row = rows.find((r) => Math.abs(r.y - y) < 3);
        if (row) row.items.push(it);
        else rows.push({ y, items: [it] });
    }
    rows.forEach((r) => r.items.sort((a, b) => a.transform[4] - b.transform[4]));
    rows.sort((a, b) => b.y - a.y);
    return rows;
}

type Piece = { str: string; from: number; to: number; url?: string };
/** A stretch of text, cut where its links are: "[GitHub] [npm]" or "[#1, #2]" are each their own, in order; else the whole of it is one. */
function cutAtLinks(str: string, urls: string[]): Piece[] {
    const tags = [/\[[^[\]]+\]/g, /#\d+/g].map((re) => spotsOf(str, re)).find((t) => t.length === urls.length);
    if (!urls.length || !tags) return [{ str, from: 0, to: str.length, url: urls.length === 1 ? urls[0] : undefined }];
    const out: Piece[] = [];
    let at = 0;
    tags.forEach((tag, k) => {
        out.push({ str: str.slice(at, tag.from).trim(), from: at, to: tag.from });
        out.push({ str: tag.text, from: tag.from, to: tag.to, url: urls[k] });
        at = tag.to;
    });
    out.push({ str: str.slice(at).trim(), from: at, to: str.length });
    return out.filter((p) => p.str);
}

/** One page's lines, top to bottom (`y` up from the page's foot, as the PDF has it). */
export function linesOf(page: number, items: Item[], pageLinks: PageLink[]): Line[] {
    const links = [...pageLinks].sort((a, b) => a.rect[0] - b.rect[0]);
    return rowsOf(items).map((row) => {
        const here = links.filter((l) => l.rect[1] < row.y + 6 && l.rect[3] > row.y + 2);
        const line: Line = { page, y: row.y, text: "", spans: [] };
        for (const it of row.items) {
            const x = it.transform[4];
            const per = it.width / it.str.length;
            const urls = here.filter((l) => l.rect[2] > x + 1 && l.rect[0] < x + it.width - 1).map((l) => l.url);
            for (const p of cutAtLinks(it.str, urls)) {
                line.text += gapBetween(line.text, p.str);
                line.spans.push({ str: p.str, x: x + p.from * per, w: (p.to - p.from) * per, h: it.height, font: it.fontName, url: p.url, from: line.text.length });
                line.text += p.str;
            }
        }
        return line;
    });
}

/** A line's spans as runs of plain, bold or linked text, neighbours of a kind joined up. */
function runsOf(spans: Span[], bold: string): Run[] {
    const out: Run[] = [];
    for (const s of spans) {
        const run: Run = { text: s.str, bold: s.font === bold || undefined, url: s.url };
        const last = out[out.length - 1];
        if (last) last.text += gapBetween(last.text, run.text);
        if (last && !last.url && !run.url && last.bold === run.bold) last.text += run.text;
        else out.push(run);
    }
    return out;
}

/** A bullet's next line, joined on (a word broken over the two is put back together). */
function carryOn(bullet: Run[], more: Run[]) {
    const end = bullet[bullet.length - 1];
    if (/[a-z]-$/.test(end.text) && /^[a-z]/.test(more[0].text)) {
        const cut = more[0].text.search(/\s|$/);
        end.text = end.text.slice(0, -1) + more[0].text.slice(0, cut);
        more[0].text = more[0].text.slice(cut);
    } else end.text += " ";
    bullet.push(...more.filter((r) => r.text));
}

/** What a line that isn't a bullet's or a heading is: "Databases: MongoDB, ...", or an entry's, with what's at the right. */
function entryOf(l: Line, bold: string, pageWidth: number, first: boolean): Block {
    const right = l.spans.filter((s, i) => i && s.x > pageWidth * 0.72 && !s.url);
    const left = l.spans.filter((s) => !right.includes(s));
    const label = left[0].str.trim();
    if (!right.length && left.length > 1 && label.endsWith(":")) return { kind: "pair", label: label.slice(0, -1), runs: runsOf(left.slice(1), bold) };
    return { kind: "entry", runs: runsOf(left, bold), right: right.map((s) => s.str).join(" ") || undefined, first };
}

function blocksOf(lines: Line[], bold: string, pageWidth: number): Block[] {
    const blocks: Block[] = [];
    for (const l of lines) {
        const [a] = l.spans;
        const last = blocks[blocks.length - 1];
        if (isHeading(l.text)) blocks.push({ kind: "heading", text: l.text });
        else if (BULLET.test(a.str.trim())) blocks.push({ kind: "bullet", runs: runsOf(l.spans.slice(1), bold) });
        else if (last?.kind === "bullet" && a.x > 12) carryOn(last.runs, runsOf(l.spans, bold));
        // (an entry's second line belongs to the one above it)
        else blocks.push(entryOf(l, bold, pageWidth, last?.kind !== "entry"));
    }
    return blocks;
}

/** The whole of it, from its lines: what's a heading, an entry, a bullet. `pageWidth` in the PDF's units. */
export function readingOf(lines: Line[], pageWidth: number): Reading {
    const first = lines.findIndex((l) => isHeading(l.text));
    if (first < 0) throw new Error("no sections found");
    const big = Math.max(...lines.map((l) => l.spans[0].h));
    const title = lines.findIndex((l) => l.spans[0].h === big);
    const contact = lines
        .slice(title + 1, first)
        .flatMap((l) => l.spans)
        .filter((s) => s.url && s.str.trim().length > 2)
        .map((s) => ({ text: s.str, url: s.url }));
    // (its bold is whatever its section headings are set in)
    const bold = lines[first].spans[0].font;
    return { name: lines[title].text, contact, blocks: blocksOf(lines.slice(first), bold, pageWidth), lines };
}

/** Where a pattern falls on the lines: which line, and from where to where along it (0 to 1 of each span it touches). */
type Hit = { line: number; page: number; y: number; h: number; x: number; w: number };
export function hitsOf(lines: Line[], mark: RegExp, measure: (s: string) => number): Hit[] {
    const out: Hit[] = [];
    lines.forEach((l, line) => {
        for (const { from, to } of spotsOf(l.text, mark)) {
            for (const s of l.spans) {
                const a = Math.max(from, s.from);
                const b = Math.min(to, s.from + s.str.length);
                if (b <= a) continue;
                // (how far along the span, by the letters' own widths)
                const all = measure(s.str) || 1;
                const x0 = measure(s.str.slice(0, a - s.from)) / all;
                const x1 = measure(s.str.slice(0, b - s.from)) / all;
                out.push({ line, page: l.page, y: l.y, h: s.h, x: s.x + x0 * s.w, w: (x1 - x0) * s.w });
            }
        }
    });
    return out;
}

/** What's typed in "find", as a pattern (null for nothing worth finding). */
export function findPattern(q: string): RegExp | null {
    const s = q.trim().replace(/\s+/g, " ");
    if (s.length < 2) return null;
    return new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+"), "gi");
}
