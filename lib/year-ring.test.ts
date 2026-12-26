import assert from "node:assert/strict";
import { test } from "node:test";
import { angleOf, draggedTo, msOf, newYearFrom, sameDayIn, yearsOf } from "./year-ring";

const NY = 100;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const on = (s: string) => Date.parse(`${s}T12:00:00Z`);

test("a date to a place in its year, and back", () => {
    assert.equal(yearsOf(Date.parse("2001-01-01T00:00:00Z")), 2001);
    assert.ok(Math.abs(yearsOf(on("1999-07-02")) - 1999.5) < 0.002);
    assert.deepEqual(["2024-02-29", "1610-01-07", "0044-03-15", "0001-12-31"].map((d) => iso(msOf(yearsOf(on(d))))), ["2024-02-29", "1610-01-07", "0044-03-15", "0001-12-31"]);
});

test("a quarter of the way round is a quarter of the year, and past New Year it's another", () => {
    const july = yearsOf(on("1999-07-02"));
    assert.ok(Math.abs(draggedTo(july, angleOf(july, NY) + 90, NY) - july - 0.25) < 1e-9);
    assert.ok(Math.abs(draggedTo(july, angleOf(july, NY) - 90, NY) - july + 0.25) < 1e-9);
    const eve = 1999.95;
    assert.equal(Math.floor(draggedTo(eve, angleOf(eve, NY) + 40, NY)), 2000);
    assert.equal(Math.floor(draggedTo(2000.05, angleOf(2000.05, NY) - 40, NY)), 1999);
});

test("a whole lap by small steps is a whole year", () => {
    const end = Array.from({ length: 36 }).reduce<number>((t) => draggedTo(t, angleOf(t, NY) - 10, NY), 1500.3);
    assert.ok(Math.abs(end - 1499.3) < 1e-9);
});

test("the same day in another year, though there mayn't be one", () => {
    assert.equal(iso(sameDayIn(on("2024-02-29"), 2023)), "2023-02-28");
    assert.equal(iso(sameDayIn(on("2026-12-26"), 44)), "0044-12-26");
});

test("set by where the Earth stands now, it stands there now", () => {
    assert.ok(Math.abs(angleOf(2026.9, newYearFrom(352, 2026.9)) - 352) < 1e-9);
    assert.ok(Math.abs(angleOf(2026.4, newYearFrom(352, 2026.9)) - 172) < 1e-9);
});
