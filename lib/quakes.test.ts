import assert from "node:assert/strict";
import { test } from "node:test";
import { degreesAfter, secondsTo } from "./earth-waves";
import { degreesApart, energyOf, readFeed, sayAgo, sayEnergy } from "./quakes";

const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(1)} is not within ${by} of ${b}`);

test("the waves come up when the standard tables say (IASP91, from the surface)", () => {
    for (const [far, push, shake] of [[30, 370, 667], [60, 607, 1101], [90, 781, 1432]]) {
        near(secondsTo("push", far), push, 6, `P at ${far}°`);
        near(secondsTo("shake", far), shake, 16, `S at ${far}°`);
    }
});
test("farther is always later, and there and back agrees", () => {
    for (let d = 1; d <= 180; d++) assert.ok(secondsTo("push", d) > secondsTo("push", d - 1), `P at ${d}°`);
    for (const d of [3, 20.5, 77, 140]) near(degreesAfter("shake", secondsTo("shake", d)), d, 0.01, "degrees");
    assert.equal(degreesAfter("push", 0), 0);
});
test("each whole size is about 32 times the last", () => {
    near(energyOf(6) / energyOf(5), 31.6, 0.1, "times");
    assert.equal(sayEnergy(0.65), "a car hitting a wall at 100 km/h");
    assert.equal(sayEnergy(2.8), "a bolt of lightning");
    assert.match(sayEnergy(5.5), /^11,000 bolts/);
    assert.match(sayEnergy(9), /^2 billion bolts/);
});
test("the feed: earthquakes only, with a size, oldest first", () => {
    const f = (id: string, time: number, mag: number | null, type = "earthquake") => ({ id, properties: { mag, place: null, time, type }, geometry: { coordinates: [10, 20, -1] as [number, number, number] } });
    const all = readFeed({ features: [f("b", 2, 4), f("a", 1, 3), f("c", 3, null), f("d", 4, 2, "quarry blast")] });
    assert.deepEqual(all.map((q) => q.id), ["a", "b"]);
    assert.equal(all[0].km, 0);
});
test("words", () => {
    near(degreesApart({ lat: 22.57, lon: 88.36 }, { lat: 51.5, lon: -0.12 }), 71.7, 0.5, "Kolkata to London");
    assert.equal(sayAgo(75 * 60_000), "1 h 15 min ago");
    assert.equal(sayAgo(20_000), "just now");
});
