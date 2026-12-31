import assert from "node:assert/strict";
import { test } from "node:test";
import { code128 } from "./code128";

test("a barcode has the right length and ends as every Code 128 does", () => {
    const bars = code128("MIITDAGA.IN");
    // 11 modules each for the start, every letter and the check, 13 for the stop
    assert.equal(bars.reduce((a, b) => a + b, 0), 11 * 13 + 13);
    assert.deepEqual(bars.slice(-7), [2, 3, 3, 1, 1, 1, 2]);
    assert.deepEqual(bars.slice(0, 6), [2, 1, 1, 2, 1, 4]);
});

test("its check digit agrees with the usual worked example", () => {
    // ("PJJ123C" comes to 54 in set A, which starts one lower, so to 55 here)
    const values = [..."PJJ123C"].map((c) => c.charCodeAt(0) - 32);
    const check = values.reduce((s, v, i) => s + v * (i + 1), 104) % 103;
    const bars = code128("PJJ123C");
    assert.equal(bars.length, 6 * 9 + 7);
    assert.equal(check, 55);
    assert.deepEqual(bars.slice(-13, -7), [3, 1, 1, 3, 2, 1]);
});

test("it refuses what the set can't hold", () => {
    assert.throws(() => code128("é"));
});
