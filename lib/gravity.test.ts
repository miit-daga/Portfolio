import assert from "node:assert/strict";
import { test } from "node:test";
import { COUNT, MERGE, pulls, startBodies, step, type Star } from "./gravity";

const seeded = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const run = (stars: Star[], own: number, seconds: number) => {
    const all = pulls(stars);
    const b = startBodies(pulls([stars[own]])[0], seeded());
    for (let t = 0; t < seconds; t += 1 / 120) step(b, all, all.find((p) => p.ids.includes(stars[own].id))!, 1 / 120, seeded(3));
    return b;
};
const round = (b: Float32Array, s: Star, within: number) => Array.from({ length: COUNT }, (_, i) => Math.hypot(b[i * 4] - s.x, b[i * 4 + 1] - s.y) < within).filter(Boolean).length;

test("alone, everything keeps going round its own star", () => {
    const s = { id: "a", x: 500, y: 400 };
    assert.equal(round(run([s], 0, 20), s, 330), COUNT);
});

test("another window close by takes some of it", () => {
    const [a, b] = [{ id: "a", x: 500, y: 400 }, { id: "b", x: 800, y: 400 }];
    const bodies = run([a, b], 0, 12);
    const taken = Array.from({ length: COUNT }, (_, i) => Math.hypot(bodies[i * 4] - b.x, bodies[i * 4 + 1] - b.y) < 140).filter(Boolean).length;
    assert.ok(taken > 5, `${taken} went over`);
});

test("two stars too close become one black hole, with the weight of both", () => {
    const apart = pulls([{ id: "a", x: 0, y: 0 }, { id: "b", x: MERGE + 1, y: 0 }]);
    assert.deepEqual(apart.map((p) => p.hole), [false, false]);
    const [hole, ...rest] = pulls([{ id: "b", x: MERGE - 20, y: 0 }, { id: "a", x: 0, y: 0 }]);
    assert.equal(rest.length, 0);
    assert.deepEqual([hole.hole, hole.x, hole.gm / apart[0].gm, hole.ids], [true, (MERGE - 20) / 2, 2, ["a", "b"]]);
});

test("nothing ever runs off to nowhere", () => {
    const b = run([{ id: "a", x: 500, y: 400 }, { id: "b", x: 560, y: 400 }, { id: "c", x: 700, y: 700 }], 1, 15);
    assert.ok(b.every(Number.isFinite));
});
