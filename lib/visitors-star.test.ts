import assert from "node:assert/strict";
import { test } from "node:test";
import { LIFE_MS, buried, diesAt, endOf, failing, isOut, kindOf, readStar } from "./visitors-star";

const star = { n: 2, born: 1000, fed: 30, last: 5000 };

test("it goes out three days after its last visitor, not before", () => {
    assert.equal(isOut(star, 5000 + LIFE_MS - 1), false);
    assert.equal(isOut(star, diesAt(star)), true);
    assert.equal(failing(star, 5000), 0);
    assert.equal(failing(star, diesAt(star)), 1);
    assert.ok(Math.abs(failing(star, diesAt(star) - 43_200_000) - 0.5) < 1e-9);
});

test("the more feed it, the hotter and bigger it is", () => {
    const all = [0, 1, 7, 8, 24, 25, 100, 250, 700, 5000].map(kindOf);
    for (const k of ["kelvin", "size"] as const) assert.deepEqual(all.map((s) => s[k]), all.map((s) => s[k]).sort((a, b) => a - b));
    assert.equal(kindOf(30).name, "yellow star, like the Sun");
    assert.deepEqual(kindOf(20).next, { name: "yellow star, like the Sun", more: 5 });
    assert.equal(kindOf(9999).next, null);
});

test("what it leaves behind goes by its size", () => {
    assert.deepEqual([1, 199, 200, 600].map(endOf), ["white dwarf", "white dwarf", "neutron star", "black hole"]);
    assert.deepEqual(buried(star), { n: 2, born: 1000, died: 5000 + LIFE_MS, fed: 30, end: "white dwarf" });
});

test("it's read back from its fields, in any order, and not if one is missing or no number", () => {
    assert.deepEqual(readStar(["last", "5000", "n", "2", "born", "1000", "fed", "30"]), star);
    assert.deepEqual([null, [], ["n", "2", "born", "1000", "fed", "30"], ["n", "2", "born", "x", "fed", "30", "last", "5000"]].map(readStar), [null, null, null, null]);
});

test("small ones are red, great ones blue", () => {
    const [red, blue] = [kindOf(1).glow, kindOf(900).glow];
    assert.ok(red[0] > red[2] && blue[2] > blue[0]);
});
