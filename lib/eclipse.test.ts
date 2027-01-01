import assert from "node:assert/strict";
import { test } from "node:test";
import { frameAt, nextMoonOver, nextOver, nextTotal, shadowAt } from "./eclipse";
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
    assert.equal(sayWait(17 * 3_600_000, true), "tomorrow");
});

test("the Moon goes red over Kolkata on New Year's Eve 2028, for 72 minutes", () => {
    const all = nextMoonOver(kolkata, from);
    const days = all.map((e) => new Date(e.peak).toISOString().slice(0, 10));
    assert.deepEqual(days.slice(0, 3), ["2028-07-06", "2028-12-31", "2029-12-20"]);
    const eve = all[1];
    assert.deepEqual([eve.of, eve.kind, sayCovered(eve.covered)], ["moon", "total", "all of it"]);
    // (Espenak's figures: 72 min 2 s, from 3 h 29 min of it partly dark)
    near((eve.whole!.to - eve.whole!.from) / 60_000, 72, 0.6, "minutes");
    near(momentOf(eve, 0.5).alt, 72, 1.5, "how high");
});

test("where the shadow is drawn agrees with how much of the Moon is said to be dark", () => {
    for (const at of [kolkata, tokyo, luxor, { lat: -33.9, lon: 151.2 }]) {
        for (const e of nextMoonOver(at, from, 4)) {
            near(coveredAt(shadowAt(e.peak, at)), e.covered, 0.012, new Date(e.peak).toISOString());
            near(coveredAt(e.frames[0]), 0, 0.004, "at first");
            near(coveredAt(e.frames.at(-1)!), 0, 0.004, "at last");
            if (e.whole) near(coveredAt(shadowAt(e.whole.from + 90_000, at)), 1, 0.004, "once it's total");
            const { m, p } = e.frames[60];
            assert.ok(m > 2.4 && m < 2.9 && p! > 4.4 && p! < 5, `${m} ${p}`);
        }
    }
});

test("it's smooth all the way, even going straight overhead", () => {
    for (const e of [...nextMoonOver(kolkata, from), ...nextOver(luxor, from, 1), ...nextOver(kolkata, from)]) {
        const all = Array.from({ length: 400 }, (_, i) => coveredAt(momentOf(e, i / 399)));
        const top = all.indexOf(Math.max(...all));
        all.forEach((c, i) => {
            if (i && Math.abs(c - all[i - 1]) > 0.03) assert.fail(`a jump at ${i}: ${all[i - 1]} to ${c}`);
            if (i && i < top) assert.ok(c >= all[i - 1] - 0.002, `down at ${i}, ${new Date(e.peak).toISOString()}: ${all[i - 1]} to ${c}`);
            if (i > top + 1) assert.ok(c <= all[i - 1] + 0.002, `up at ${i}, ${new Date(e.peak).toISOString()}: ${all[i - 1]} to ${c}`);
        });
    }
});
