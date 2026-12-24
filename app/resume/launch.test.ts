import assert from "node:assert/strict";
import { test } from "node:test";
import { rumble, shaking } from "./launch";

test("nothing shakes before the engine lights or after it stops", () => {
    for (const ms of [0, 300, 2400, 3500]) assert.equal(rumble(ms), 0);
    assert.ok(rumble(700) > rumble(2200) && rumble(2200) > 0);
});

test("the shaking stays within its size, and starts and ends in place", () => {
    const frames = shaking(5, 1);
    const moves = frames.map((f) => String(f.translate).split(" ").map(parseFloat));
    assert.ok(moves.flat().every((v) => Math.abs(v) <= 5));
    assert.ok(moves.flat().some((v) => Math.abs(v) > 2));
    assert.deepEqual([moves[0], moves.at(-1)], [[0, 0], [0, 0]].map((p) => p.map(Math.abs)));
    assert.equal(frames.at(-1)?.offset, 1);
});
