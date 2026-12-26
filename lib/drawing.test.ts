import assert from "node:assert/strict";
import { test } from "node:test";
import { INK, SIDE, canBe, framedAt, inksOf, isMonth, lengthOf, lineAt, monthOf, pack, readLine, sayMonth, thin, unpack, type Point } from "./drawing";

const wave = (n: number): Point[] => Array.from({ length: n }, (_, i) => [200 + (i / n) * 3000, 2000 + Math.sin(i / 40) * 400]);

test("a line survives being packed, to the nearest step", () => {
    const pts: Point[] = [[0, 0], [63, 64], [4095, 1], [2048.4, 777.6]];
    assert.deepEqual(unpack(pack(pts)), [[0, 0], [63, 64], [4095, 1], [2048, 778]]);
    assert.deepEqual(unpack(pack([[-50, 9999]])), [[0, 4095]]);
});

test("what isn't a packed line has no points", () => {
    for (const bad of ["", "AAA", "AAA*", "AAAA".repeat(181), "<b>x"]) assert.deepEqual(unpack(bad), []);
});

test("thinning keeps the shape, and both ends", () => {
    const pts = wave(2000);
    const few = thin(pts);
    assert.ok(few.length <= 180 && few.length > 10, `${few.length} points`);
    assert.deepEqual([few[0], few.at(-1)], [pts[0], pts.at(-1)]);
    assert.ok(Math.abs(lengthOf(few) / lengthOf(pts) - 1) < 0.01);
    assert.deepEqual(thin([[0, 0], [50, 0], [100, 0]]), [[0, 0], [100, 0]]);
});

test("a scribble as jagged as can be still fits", () => {
    const pts = Array.from({ length: 1500 }, (_, i): Point => [2000 + (i % 2) * 9, 100 + i * 2]);
    assert.ok(thin(pts).length <= 180);
});

test("a line can be neither a dot nor longer than its ink", () => {
    assert.equal(canBe(pack([[100, 100], [120, 100]])), false);
    assert.equal(canBe(pack([[100, 100], [900, 100]])), true);
    const there = (n: number) => pack(Array.from({ length: n }, (_, i): Point => [i % 2 ? SIDE - 1 : 0, 50]));
    assert.equal(canBe(there(3)), true);
    assert.ok(lengthOf(unpack(there(4))) > INK);
    assert.equal(canBe(there(4)), false);
});

test("a stored line is read back, and a damaged one isn't", () => {
    const line = { id: "0a1b2c3d", ink: 2, path: pack([[0, 0], [900, 900]]), from: "Kolkata", at: 5 };
    assert.deepEqual(readLine(JSON.stringify(line)), line);
    for (const bad of [{ ...line, id: "x" }, { ...line, path: "zz" }, { ...line, at: "5" }, null, 7]) assert.equal(readLine(JSON.stringify(bad)), null);
    assert.equal(readLine("{"), null);
});

test("a month ends when the next begins, whatever the year", () => {
    assert.equal(monthOf(Date.UTC(2026, 11, 31, 23, 59)), "2026-12");
    assert.equal(framedAt("2026-12"), Date.UTC(2027, 0, 1));
    assert.equal(monthOf(framedAt("2027-01")), "2027-02");
    assert.equal(sayMonth("2026-12"), "December 2026");
    assert.deepEqual(["2026-13", "2026-1", "x", null].map(isMonth), [false, false, false, false]);
});

test("every month has four inks of its own", () => {
    const all = Array.from({ length: 12 }, (_, i) => inksOf(`2027-${String(i + 1).padStart(2, "0")}`));
    assert.ok(all.every((m) => m.length === 4 && m.every((k) => /^#[0-9a-f]{6}$/.test(k.hex) && k.name.length > 2)));
    assert.equal(new Set(all.flat().map((k) => k.hex)).size, 48);
});

test("the line pressed is the nearest, and only if it's near", () => {
    const of = (id: string, pts: Point[]) => ({ line: { id, ink: 0, path: "", from: null, at: 0 }, pts });
    const lines = [of("a", [[0, 0], [1000, 0]]), of("b", [[0, 100], [1000, 100]])];
    assert.equal(lineAt(lines, [500, 70], 60)?.id, "b");
    assert.equal(lineAt(lines, [500, 400], 60), null);
});
