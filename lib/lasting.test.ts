import assert from "node:assert/strict";
import { test } from "node:test";
import { LASTS, isGone, letterEnds, writtenIn } from "./lasting";

const left = (line: string, years: number) => {
    const ends = letterEnds(line);
    return [...line].filter((c, i) => c.trim() && !isGone(ends[i], years)).length;
};

test("things go in order, one after another", () => {
    assert.ok(LASTS.every((l, i) => !i || l.till > LASTS[i - 1].till));
    assert.equal(LASTS.filter((l) => isGone(l.till, 1000)).length, 4);
    assert.equal(LASTS.filter((l) => isGone(l.till, 1e14)).length, LASTS.length);
});

test("a line loses its letters slowly, and none come back", () => {
    const line = "I was here, and it was raining in Kolkata.";
    const all = [...line].filter((c) => c.trim()).length;
    const counts = [0, 59, 1000, 12_000, 40_000, 100_000, 1_300_000, 250_000_000, 1_000_000_000].map((y) => left(line, y));
    assert.deepEqual([counts[0], counts[1], counts.at(-1)], [all, all, 0]);
    assert.ok(counts.every((n, i) => !i || n <= counts[i - 1]), `${counts}`);
    assert.ok(counts[2] >= all * 0.85 && counts[3] < all * 0.75 && counts[6] > 0 && counts[7] > 0, `${counts}`);
});

test("the same line always goes the same way, and gaps have nothing to lose", () => {
    assert.deepEqual(letterEnds("hello there"), letterEnds("hello there"));
    assert.equal(letterEnds("a b")[1], Infinity);
    assert.deepEqual(letterEnds(""), []);
    assert.equal(letterEnds("x").length, 1);
    assert.ok(letterEnds("x")[0] <= 1_000_000_000);
});

test("what it's written in", () => {
    assert.deepEqual([0, 34, 120, 12_000, 99_999.99, 1_300_000, 5e9].map(writtenIn), ["screen", "screen", "ink", "mud", "clay", "stone", "gone"]);
});
