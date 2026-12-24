import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { findPattern, hitsOf, isHeading, linesOf, readingOf, type Item, type PageLink } from "./reading";

// A page 600 wide, in the resume's own manner: bold headings and labels, bullets
// at 7 with their text at 17, dates at the right.
const at = (x: number, y: number, str: string, fontName = "plain", height = 10): Item => ({ str, width: str.length * 5, height, fontName, transform: [1, 0, 0, 1, x, y] });
const link = (x: number, y: number, right: number, url: string): PageLink => ({ url, rect: [x, y - 2, right, y + 9] });
const read = (items: Item[], links: PageLink[] = []) => readingOf(linesOf(0, items, links), 600);
const HEAD = at(7, 700, "WORK EXPERIENCE", "bold");

describe("linesOf", () => {
    test("puts text on lines, top to bottom and left to right, whatever order it came in", () => {
        const lines = linesOf(0, [at(7, 100, "below"), at(60, 200, "right"), at(7, 200, "left")], []);
        assert.deepEqual(lines.map((l) => l.text), ["left right", "below"]);
    });
    test("keeps a symbol that sits a hair off its line on that line", () => {
        const lines = linesOf(0, [at(7, 100, "35s to"), at(40, 101.5, "≤"), at(50, 100, "5s")], []);
        assert.deepEqual(lines.map((l) => l.text), ["35s to ≤ 5s"]);
    });
    test("skips blank pieces, and puts no space before a comma or after a bracket", () => {
        const [line] = linesOf(0, [at(7, 100, "tools ["), at(50, 100, " "), at(60, 100, "npm"), at(80, 100, ", more")], []);
        assert.equal(line.text, "tools [npm, more");
    });
    test("gives two bracketed links on one piece a link each, in order", () => {
        const [line] = linesOf(0, [at(100, 50, "[GitHub] [npm]")], [link(145, 50, 170, "npm.example"), link(100, 50, 140, "git.example")]);
        assert.deepEqual(line.spans.map((s) => [s.str, s.url]), [["[GitHub]", "git.example"], ["[npm]", "npm.example"]]);
        assert.deepEqual(line.spans.map((s) => [s.x, s.w]), [[100, 40], [145, 25]]);
    });
    test("gives two numbers in one bracket a link each", () => {
        const [line] = linesOf(0, [at(0, 50, "calls [#1, #2]")], [link(30, 50, 45, "one"), link(50, 50, 65, "two")]);
        assert.deepEqual(line.spans.filter((s) => s.url).map((s) => [s.str, s.url]), [["#1", "one"], ["#2", "two"]]);
        assert.equal(line.text, "calls [#1, #2]");
    });
    test("links a piece only to what lies under it", () => {
        const lines = linesOf(0, [at(0, 50, "first"), at(100, 50, "second"), at(0, 62, "above")], [link(100, 50, 130, "two")]);
        assert.deepEqual(lines.flatMap((l) => l.spans.map((s) => [s.str, s.url])), [["above", undefined], ["first", undefined], ["second", "two"]]);
    });
    test("links the whole piece when it has one link and no brackets, and leaves other lines alone", () => {
        const lines = linesOf(0, [at(0, 50, "doi.org/10"), at(0, 30, "plain")], [link(0, 50, 50, "doi")]);
        assert.deepEqual(lines.map((l) => l.spans[0].url), ["doi", undefined]);
    });
});

describe("isHeading", () => {
    test("is a whole line in capitals, and nothing shorter or mixed", () => {
        assert.deepEqual(["WORK EXPERIENCE", "PUBLICATIONS & PATENTS", "SKILLS", "AWS", "Skills", "PART 2 OF IT", "SKILLS and more"].map(isHeading), [true, true, true, false, false, false, false]);
    });
});

describe("readingOf", () => {
    test("finds the name, the contact links and not the icons beside them", () => {
        const r = read([at(200, 800, "Ada Lovelace", "title", 20), at(7, 780, "H", "icon"), at(20, 780, "ada@example.com"), HEAD], [link(7, 780, 100, "mailto:ada@example.com")]);
        assert.equal(r.name, "Ada Lovelace");
        assert.deepEqual(r.contact, [{ text: "ada@example.com", url: "mailto:ada@example.com" }]);
    });
    test("reads an entry's two lines, its date, and starts afresh after its bullets", () => {
        const r = read([HEAD, at(7, 680, "Engine Co", "title"), at(480, 680, "1843"), at(7, 668, "Programmer", "bold"), at(7, 650, "•"), at(17, 650, "Wrote notes."), at(7, 630, "Next Co", "title")]);
        assert.deepEqual(r.blocks.slice(1), [
            { kind: "entry", runs: [{ text: "Engine Co", bold: undefined, url: undefined }], right: "1843", first: true },
            { kind: "entry", runs: [{ text: "Programmer", bold: true, url: undefined }], right: undefined, first: false },
            { kind: "bullet", runs: [{ text: "Wrote notes.", bold: undefined, url: undefined }] },
            { kind: "entry", runs: [{ text: "Next Co", bold: undefined, url: undefined }], right: undefined, first: true },
        ]);
    });
    test("carries a bullet over its lines, mending a word broken between them", () => {
        const r = read([HEAD, at(7, 650, "•"), at(17, 650, "Audit of determina-"), at(17, 638, "tion and more"), at(17, 626, "to say.")]);
        assert.deepEqual(r.blocks[1], { kind: "bullet", runs: [{ text: "Audit of determination", bold: undefined, url: undefined }, { text: " and more ", bold: undefined, url: undefined }, { text: "to say.", bold: undefined, url: undefined }] });
    });
    test("joins neighbours of a kind, and keeps bold and links apart from them", () => {
        const items = [HEAD, at(7, 650, "•"), at(17, 650, "SciPy", "bold"), at(50, 650, "fixed"), at(80, 650, "a crash"), at(130, 650, "here"), at(160, 650, "now")];
        assert.deepEqual(read(items, [link(130, 650, 150, "pr")]).blocks[1], {
            kind: "bullet",
            runs: [{ text: "SciPy ", bold: true, url: undefined }, { text: "fixed a crash ", bold: undefined, url: undefined }, { text: "here ", bold: undefined, url: "pr" }, { text: "now", bold: undefined, url: undefined }],
        });
    });
    test("takes a line for an entry when it has a colon but no list, or a date at the right", () => {
        const r = read([HEAD, at(7, 650, "Languages:", "bold"), at(7, 630, "Term:", "bold"), at(480, 630, "1843")]);
        assert.deepEqual(r.blocks.slice(1).map((b) => b.kind), ["entry", "entry"]);
    });
    test("reads a bold label and its list as a pair", () => {
        const r = read([HEAD, at(7, 650, "Databases:", "bold"), at(158, 650, "MySQL, Redis")]);
        assert.deepEqual(r.blocks[1], { kind: "pair", label: "Databases", runs: [{ text: "MySQL, Redis", bold: undefined, url: undefined }] });
    });
    test("refuses a page without sections, rather than guess", () => {
        assert.throws(() => read([at(7, 700, "just words")]), /no sections found/);
    });
});

describe("finding words", () => {
    const width = (s: string) => s.length;
    test("findPattern minds neither case nor spacing, and takes symbols as they are", () => {
        assert.equal(findPattern(" a "), null);
        assert.equal("we use CI/CD and c++".replace(findPattern("ci/cd") ?? "", "X"), "we use X and c++");
        assert.equal("we use C++ here".replace(findPattern("c++") ?? "", "X"), "we use X here");
        assert.equal("system   design".replace(findPattern("System design") ?? "", "X"), "X");
    });
    test("hitsOf places a word along its piece", () => {
        const lines = linesOf(2, [at(100, 50, "Uses Redis daily")], []);
        assert.deepEqual(hitsOf(lines, /redis/gi, width), [{ line: 0, page: 2, y: 50, h: 10, x: 125, w: 25 }]);
    });
    test("hitsOf marks both pieces of something set in two", () => {
        const lines = linesOf(0, [at(0, 50, "Big"), at(100, 50, "Query")], []);
        assert.deepEqual(hitsOf(lines, /big query/gi, width).map((h) => [h.x, h.w]), [[0, 15], [100, 25]]);
    });
});
