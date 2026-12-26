import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { keepGhost, loadGhost } from "./ghost";

const kept = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } });
beforeEach(() => kept.clear());

const DELTA = [true, false];
const samples = [[1, 0], [4, 1], [9, 0]];
const load = (field: string) => loadGhost("run", field, 2, DELTA, 100);

test("the best attempt at a field comes back as it was flown, and only on that field", () => {
    assert.equal(keepGhost("run", "today", { score: 50, samples }, DELTA), true);
    assert.deepEqual(load("today"), { score: 50, samples });
    assert.equal(load("tomorrow"), null);
});

test("a worse one isn't kept, a better one is; for a race, the lower time is the better", () => {
    const scores = (lower: boolean) => [50, 40, 60].map((score) => keepGhost(lower ? "race" : "run", "today", { score, samples }, DELTA, lower));
    assert.deepEqual(scores(false), [true, false, true]);
    assert.deepEqual(scores(true), [true, true, false]);
});

test("a damaged one is no ghost at all", () => {
    const damaged = ["{", "null", '{"field":"today","score":"5","tape":""}', '{"field":"today","score":5}'];
    assert.deepEqual(damaged.map((d) => (kept.set("arcade-ghost-run", d), load("today"))), [null, null, null, null]);
});
