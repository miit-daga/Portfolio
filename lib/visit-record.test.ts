import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { PLACES, STEPS, compose, decode, encode, mostly, toSteps, type Step, type Visit } from "./visit-record";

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

// Records people have been sent must go on sounding as they did. If a change here is meant, so are new numbers.
const LINK = "FGCFFGKKKJLLOMOOSTTSSVVUWWaZaabbbbaZdefffegggijjijkkjdeeddcddcEF.htzmy.d.CYGNUS-41";
const print = (code: string) => {
    const notes = compose(decode(code)!).notes.map((n) => [...[n.t, n.midi, n.long, n.loud].map((x) => Number(x.toFixed(6))), n.voice]);
    return createHash("sha256").update(JSON.stringify(notes)).digest("hex").slice(0, 16);
};

test("a link sent long ago still plays the same tune, by day and by night", () => {
    assert.equal(print(LINK), "2614493fe509e0b0");
    assert.equal(print(LINK.replace("htzmy", "hu03m")), "a324dca2343ef8c8");
});

test("the places keep their numbers, which old links mean them by", () => {
    assert.deepEqual(PLACES.map((p) => p.id), ["hero", "about-me", "workex", "education", "skills-achievements", "projects", "publications", "contact", "/resume", "/terminal", "/arcade", "/isro", "/lightspeed", "/gravity", "/star", "else"]);
});

const of = (steps: Step[]) => compose({ ...A, steps }).notes;
const still = (energy: number) => Array.from({ length: STEPS }, () => ({ place: 2, energy }));
const count = (steps: Step[], voice: string) => of(steps).filter((n) => n.voice === voice).length;

test("a chord to every bar, a bell to every change of place, and more notes the livelier it was", () => {
    assert.deepEqual([1, 2, 3].map((e) => count(still(e), "keys")), [68, 68, 132]);
    assert.ok(count(still(0), "keys") < 40);
    assert.deepEqual([1, 2].map((e) => count(still(e), "bass")), [9, 17]);
    assert.deepEqual([count(still(1), "pad"), count(still(1), "bell")], [32, 0]);
    const moving = still(1).map((s, i) => ({ ...s, place: Math.floor(i / 16) }));
    assert.equal(count(moving, "bell"), 3);
    assert.ok(of(moving).every((n) => n.voice !== "bell" || n.midi <= 90));
});

test("in each step, where most of it was, and how lively on the whole", () => {
    const part = [{ place: 3, energy: 0 }, { place: 4, energy: 2 }, { place: 4, energy: 1 }];
    assert.deepEqual(toSteps(Array(STEPS).fill(part).flat())[9], { place: 4, energy: 1 });
    assert.equal(toSteps(still(3))[0].energy, 3);
    assert.deepEqual(toSteps([])[0], { place: 0, energy: 0 });
});

test("a link from somewhere that isn't on the site gives nothing, nor one with more after it", () => {
    assert.deepEqual([`${LINK}x`, `x${LINK}`, LINK.replace("CYGNUS-41", "CYGNUS-4123")].map(decode), [null, null, null]);
});
