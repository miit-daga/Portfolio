import assert from "node:assert/strict";
import { test } from "node:test";
import { COUNT, MERGE, place, pulls, startBodies, step, type Star } from "./gravity";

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

const round3 = (b: Float32Array) => [...b].map((v) => Number(v.toFixed(2)));
const star = { x: 100, y: 50, gm: 1.5e6, hole: false, ids: ["a"] };
const one = (...b: number[]) => new Float32Array(b);

test("a body starts on a circle, as fast as it takes to stay on it", () => {
    // (88 pixels out: the square root of 1.5e6 * 88^2 / (88^2 + 16^2)^1.5, across the way in)
    const b = new Float32Array(8);
    place(b, 0, star, () => 0);
    place(b, 1, star, () => 0.25);
    assert.deepEqual(round3(b), [188, 50, 0, 127.41, 100, 184, -104.68, 0]);
    const wider = new Float32Array(4);
    place(wider, 0, { ...star, hole: true }, () => 0);
    assert.equal(wider[0], 210);
});

test("dust starts between 62 and 272 pixels out", () => {
    const b = new Float32Array(COUNT * 4);
    place(b, 10, star, () => 0);
    assert.equal(b[40], 162);
    assert.ok(Array.from({ length: COUNT }, (_, i) => startBodies(star, seeded(i + 1))[i * 4]).every((x) => Math.abs(x - 100) <= 272));
});

test("three stars together weigh three, from the middle of them all, whichever comes first", () => {
    const three = [{ id: "c", x: 90, y: 60 }, { id: "a", x: 0, y: 0 }, { id: "b", x: 30, y: 30 }];
    const [hole] = pulls(three);
    assert.deepEqual([hole.x, hole.y, hole.gm, hole.ids], [40, 30, 4.5e6, ["a", "b", "c"]]);
    assert.deepEqual(pulls([...three].reverse()), pulls(three));
    assert.equal(pulls([{ id: "a", x: 0, y: 0 }, { id: "b", x: 0, y: MERGE + 1 }]).length, 2);
});

test("a body at rest falls toward the star, by its pull over the time", () => {
    // (300 pixels out nothing steadies it: 1.5e6 * 300 / (300^2 + 16^2)^1.5 = 16.6 pixels a second, each second)
    const b = one(400, 50, 0, 0);
    step(b, [star], star, 0.1);
    assert.deepEqual(round3(b), [399.83, 50, -1.66, 0]);
    const below = one(100, 350, 0, 0);
    step(below, [star], star, 0.1);
    assert.deepEqual(round3(below), [100, 349.83, 0, -1.66]);
});

test("what falls in, or is flung out of sight, starts again round its own star", () => {
    const b = one(110, 50, 0, 0, 100, 2100, 0, 0);
    step(b, [star], star, 0.001, () => 0);
    assert.deepEqual(round3(b), [188, 50, 0, 127.41, 234, 50, 0, 104.68]);
    // (a star's edge is farther out than a black hole's)
    const near = one(132, 50, 0, 0);
    step(near, [{ ...star, hole: true }], star, 0.001, () => 0);
    assert.ok(Math.abs(near[0] - 132) < 0.1);
});

test("dust knocked off its circle settles back into going round, the way it was turning", () => {
    const settled = (vy: number) => {
        const b = one(250, 50, 40, vy);
        Array.from({ length: 1200 }, () => step(b, [star], star, 1 / 120, seeded()));
        const [x, y] = [b[0] - 100, b[1] - 50];
        const r = Math.hypot(x, y);
        return { out: Math.abs((x * b[2] + y * b[3]) / r), turn: Math.sign(x * b[3] - y * b[2]) };
    };
    assert.deepEqual([settled(60).turn, settled(-60).turn], [1, -1]);
    assert.ok(settled(60).out < 12);
});
