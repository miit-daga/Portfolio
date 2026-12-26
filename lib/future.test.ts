import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { MOMENTS, calendar, earthAt, momentAt, momentIn, placeOf, sayYears, skyAt, snapped, sunAt, yearsAt } from "./future";

test("the slider goes through every moment, in order", () => {
    const years = MOMENTS.map((m) => m.years);
    assert.ok(years.every((y, i) => Math.abs(yearsAt(placeOf(i)) - y) <= y * 1e-6 + 1e-6));
    assert.deepEqual(years.map((_, i) => momentAt(placeOf(i))), years.map((_, i) => i));
    assert.deepEqual(years, [...new Set(years)].sort((a, b) => a - b));
    const along = Array.from({ length: 1001 }, (_, i) => yearsAt(i / 1000));
    assert.deepEqual(along, [...along].sort((a, b) => a - b));
});

test("let go all but at a moment, it's at that moment; otherwise it stays where it was put", () => {
    assert.deepEqual([placeOf(13) - 0.0002, placeOf(13) + 0.0002].map(snapped), [placeOf(13), placeOf(13)]);
    assert.equal(snapped(placeOf(13) + 0.01), placeOf(13) + 0.01);
    assert.equal(momentAt(placeOf(13) - 0.0002), 12);
});

test("a place rounded to six decimals, as GSAP leaves it, is still at its moment, so the next is the next", () => {
    const rounded = MOMENTS.map((_, i) => momentAt(Math.round(placeOf(i) * 1e6) / 1e6));
    assert.deepEqual(rounded, MOMENTS.map((_, i) => i));
});

test("the stars drift out of their places, and at last go dark", () => {
    assert.deepEqual([0, 1e6, 1e15].map(skyAt), [{ moved: 0, light: 1 }, { moved: 1, light: 1 }, { moved: 1, light: 0 }]);
});

test("its own dates are right", () => {
    const from = Date.UTC(2026, 11, 26);
    const on = (y: number) => new Date(from + y * 365.25 * 86_400_000).toISOString().slice(0, 7);
    assert.equal(on(MOMENTS[1].years), "2031-03");
    assert.equal(on(MOMENTS[2].years), "2032-11");
    assert.equal(on(MOMENTS[3].years), "2061-07");
});

test("years as people say them", () => {
    assert.deepEqual([0, 4.25, 120, 12_000, 1_300_000, 2.5e8, 7.59e9, 1e14].map(sayYears), ["Today", "In 4 years", "In 120 years", "In 12,000 years", "In 1.3 million years", "In 250 million years", "In 7.59 billion years", "In 100 trillion years"]);
    assert.equal(calendar(4.25, 2026.98), "The year 2031");
    assert.equal(calendar(40_000, 2026.98), "The year 42,000");
    assert.equal(calendar(2e6, 2026.98), null);
});

test("between those, a year is said to its likely precision, and no calendar is kept past a million", () => {
    assert.deepEqual([0.5, 0.95, 1, 9.6, 47, 994, 1234].map(sayYears), ["Within a year", "Within a year", "In 1 year", "In 10 years", "In 47 years", "In 990 years", "In 1,230 years"]);
    assert.deepEqual([0, 1000, 1e6].map((y) => calendar(y, 2026.98)), [null, "The year 3026", null]);
});

test("each Earth comes over the last, and the Sun's colour goes from yellow to red to white", () => {
    assert.deepEqual(earthAt(0).faces, [1, 0, 0, 0, 0]);
    assert.deepEqual(earthAt(1.5e9).faces, [1, 1, 1, 0, 0]);
    assert.deepEqual(earthAt(7.4e9).faces, [1, 1, 1, 1, 1]);
    assert.deepEqual([0, 7e9, 9e9].map((y) => sunAt(y).glow.map((v) => Number(v.toFixed(6)))), [[1, 0.8, 0.5], [1, 0.2, 0.045], [0.75, 0.85, 1]]);
});

test("the Sun swells, takes the Earth, blows away and cools", () => {
    assert.ok(sunAt(0).radius < 0.05 && sunAt(7.55e9).radius > 0.6);
    assert.ok(sunAt(7.8e9).nova > 0.4 && sunAt(7.8e9).nova < 0.6);
    assert.ok(sunAt(9e9).radius < 0.02 && sunAt(1e13).light === 0);
    assert.equal(earthAt(1e9).there, 1);
    assert.equal(earthAt(7.6e9).there, 0);
});

test("something is left of the site at every moment, and never the same thing twice", () => {
    assert.equal(new Set(MOMENTS.map((m) => m.left)).size, MOMENTS.length);
    assert.ok(MOMENTS.every((m) => m.left === "online" || existsSync(`public/future/${m.left}.webp`) || ["expired", "screenshot"].includes(m.left)));
});

test("what's shown changes with the words, not before or after", () => {
    assert.deepEqual(MOMENTS.map((_, i) => momentIn(yearsAt(placeOf(i)))), MOMENTS.map((_, i) => i));
    assert.deepEqual([0, 3, 4.3, 100, 11_000, 1e15].map(momentIn), [0, 0, 1, 3, 5, 18]);
});
