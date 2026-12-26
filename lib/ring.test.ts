import assert from "node:assert/strict";
import { test } from "node:test";
import { CITIES, byAir, flown, ringAll, shareOfLight } from "./ring";

const kolkata = { name: "Kolkata", lat: 22.57, lon: 88.36 };

test("every city has its place, and its own code", () => {
    assert.ok(CITIES.every((c) => c.spot && /^[a-z]{2}-[a-z]+-\d$/.test(c.code)));
    assert.equal(new Set(CITIES.map((c) => c.code)).size, CITIES.length);
});

test("the first go isn't counted, the best of the rest is, and they come quickest first", async () => {
    const heard: number[] = [];
    const legs = await ringAll(kolkata, (n) => heard.push(n), async (url) => {
        if (url.includes("sa-east-1")) throw new Error("nobody there");
        const n = Number(url.slice(-1));
        const slow = CITIES.findIndex((c) => url.includes(`.${c.code}.`)) + 1;
        return n === 0 ? 5 : slow * 20 + (n === 3 ? 0 : 7);
    });
    assert.equal(legs.length, CITIES.length - 1);
    assert.deepEqual(heard, Array.from({ length: CITIES.length - 1 }, (_, i) => i + 1));
    assert.deepEqual([legs[0].to.name, legs[0].ms, legs[1].ms], ["Mumbai", 20, 40]);
    assert.ok(legs.every((l, i) => !i || l.ms >= legs[i - 1].ms));
});

test("one that answers once and then drops still counts", async () => {
    const legs = await ringAll(kolkata, () => {}, async (url) => {
        if (/n=[23]/.test(url)) throw new Error("dropped");
        return 90;
    });
    assert.equal(legs.length, CITIES.length);
});

test("next to things people know", () => {
    assert.equal(flown(320), "80 m");
    assert.deepEqual([300, 850, 1660, 12_900].map(byAir), ["under an hour", "about 1 and a half hours", "about 2 and a half hours", "about 15 and a half hours"]);
    assert.equal(shareOfLight({ ms: 200, light: 100 }), 50);
    assert.equal(shareOfLight({ ms: 0, light: 5 }), 100);
});
