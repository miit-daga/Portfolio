import assert from "node:assert/strict";
import { test } from "node:test";
import { kmAt, placeOf, stopsFor } from "./dig";
import { FINDS, sayMissed, seenFrom } from "./dig-finds";

const stops = stopsFor(true);

test("everything buried is on the way down, in order", () => {
    const at = FINDS.map((f) => placeOf(stops, f.km));
    assert.deepEqual(at, [...at].sort((a, b) => a - b));
    FINDS.forEach((f, i) => assert.ok(Math.abs(kmAt(stops, at[i]) - f.km) < 0.01));
});

test("a find grows and moves outward as it's come to, then is gone", () => {
    const find = FINDS[1];
    const there = placeOf(stops, find.km);
    const [far, near] = [seenFrom(stops, find, there - 1), seenFrom(stops, find, there - 0.3)];
    assert.ok(far && near);
    assert.ok(near.size > far.size * 3);
    assert.ok(Math.hypot(near.x, near.y) > Math.hypot(far.x, far.y));
    assert.ok(far.clear < near.clear);
    assert.equal(seenFrom(stops, find, there), null);
    assert.equal(seenFrom(stops, find, there - 3), null);
});

test("what was missed is said in words", () => {
    const all = FINDS.map((f) => f.id);
    assert.equal(sayMissed(all), "");
    assert.equal(sayMissed(all.filter((id) => id !== "iron")), "a piece of a core at 5,400 km");
    assert.equal(sayMissed(all.filter((id) => id !== "gold" && id !== "garnet")), "gold at 3.3 km and garnets at 27 km");
});
