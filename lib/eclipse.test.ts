import assert from "node:assert/strict";
import { test } from "node:test";
import { frameAt, nextOver, nextTotal } from "./eclipse";
import { coveredAt, momentOf, sayCovered, sayWait, shareOf, whereToLook } from "./eclipse-view";

const from = new Date("2026-12-26T12:00:00Z");
const [kolkata, luxor, tokyo] = [{ lat: 22.57, lon: 88.36 }, { lat: 25.69, lon: 32.64 }, { lat: 35.68, lon: 139.76 }];
const near = (v: number, to: number, by: number, what = "") => assert.ok(Math.abs(v - to) <= by, `${what} ${v}, not ${to}`);

test("Luxor goes dark on 2 August 2027, for over six minutes", () => {
    const [e] = nextOver(luxor, from, 1);
    assert.equal(new Date(e.peak).toISOString().slice(0, 10), "2027-08-02");
    assert.deepEqual([e.kind, sayCovered(e.covered)], ["total", "all of it"]);
    // (NASA's own figure for Luxor is 6 min 19 s or so)
    assert.ok(e.whole);
    near((e.whole.to - e.whole.from) / 1000, 380, 10, "seconds");
    assert.equal(whereToLook(momentOf(e, shareOf(e, e.peak))), "almost straight up");
});

test("where the Moon is drawn agrees with how much is said to be covered", () => {
    for (const at of [kolkata, tokyo, luxor]) {
        for (const e of nextOver(at, from, 4)) {
            const deepest = momentOf(e, shareOf(e, e.peak));
            near(Math.min(1, coveredAt(frameAt(e.peak, at))), e.covered, 0.004, new Date(e.peak).toISOString());
            near(coveredAt(deepest), e.covered, 0.02, "between frames");
            // it starts and ends just touching
            near(coveredAt(e.frames[0]), 0, 0.002);
            near(coveredAt(e.frames.at(-1)!), 0, 0.002);
        }
    }
});

test("one from Kolkata: small, in the afternoon, in the west", () => {
    const [e] = nextOver(kolkata, from, 1);
    assert.equal(e.kind, "part");
    near(e.covered, 0.06, 0.01);
    assert.equal(whereToLook(momentOf(e, shareOf(e, e.peak))), "two fists above the horizon, in the west");
});

test("how much of a disc is covered", () => {
    assert.equal(coveredAt({ x: 2.1, y: 0, m: 1 }), 0);
    assert.equal(coveredAt({ x: 0, y: 0, m: 1.05 }), 1);
    near(coveredAt({ x: 0, y: 0, m: 0.95 }), 0.9025, 1e-9); // a ring
    near(coveredAt({ x: 1, y: 0, m: 1 }), 0.391, 0.001);
});

test("the next total one, however long that is", async () => {
    assert.equal(await nextTotal(luxor, from, () => true), 2027);
    assert.equal(await nextTotal({ lat: 40.7, lon: -74 }, from, () => true), 2079);
    assert.equal(await nextTotal(kolkata, from, () => false), null);
});

test("as people say it", () => {
    assert.deepEqual([0.003, 0.06, 0.994, 1].map(sayCovered), ["less than 1%", "6%", "99.4%", "all of it"]);
    assert.deepEqual([0.2, 1, 40, 219, 3000].map((d) => sayWait(d * 86_400_000)), ["today", "in 1 day", "in 40 days", "in 7 months", "in 8 years"]);
});
