import assert from "node:assert/strict";
import { test } from "node:test";
import { PLACES, STEPS, compose, decode, encode, mostly, toSteps, type Visit } from "./visit-record";

const visit = (places: number[], energy = 2): Visit => ({ steps: toSteps(places.map((place, i) => ({ place, energy: i % 5 === 0 ? 0 : energy }))), at: 29_970_000, long: 11, name: "ANDROMEDA-93" });
const A = visit([0, 0, 1, 1, 2, 5, 5, 5, 6, 7]);

test("a visit, however long, comes to 64 steps", () => {
    for (const n of [1, 10, 64, 1000]) assert.equal(toSteps(Array.from({ length: n }, () => ({ place: 3, energy: 1 }))).length, STEPS);
    assert.deepEqual(toSteps([{ place: 1, energy: 0 }, { place: 2, energy: 3 }]).map((s) => s.place), [...Array(32).fill(1), ...Array(32).fill(2)]);
});

test("a link gives back the same visit, and a damaged one nothing", () => {
    assert.deepEqual(decode(encode(A)), A);
    const code = encode(A);
    for (const bad of ["", code.slice(1), code.replace("ANDROMEDA", "<b>"), code.replace(/\./g, ","), `${code.slice(0, 63)}!${code.slice(64)}`]) assert.equal(decode(bad), null);
    assert.ok(PLACES.length <= 16);
});

test("the same visit always sounds the same, and another doesn't", () => {
    assert.deepEqual(compose(A), compose(A));
    assert.notDeepEqual(compose(A).notes, compose(visit([0, 4, 4, 8, 9, 9])).notes);
});

test("the tune keeps to one scale, within what can be heard, and ends", () => {
    for (const v of [A, visit([15, 3, 12, 7], 3), visit([2], 0)]) {
        const { notes, length } = compose(v);
        assert.ok(new Set(notes.map((n) => n.midi % 12)).size <= 7);
        assert.ok(notes.every((n) => n.midi > 24 && n.midi < 108 && n.t >= 0 && n.t < length));
        assert.ok(length > 18 && length < 36);
    }
});

test("where the time went", () => {
    const [first] = mostly(A);
    assert.equal(first.id, PLACES[5].id);
    assert.ok(Math.abs(mostly(A).reduce((n, p) => n + p.share, 0) - 1) < 1e-9);
});
