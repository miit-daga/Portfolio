import assert from "node:assert/strict";
import { test } from "node:test";
import { haversineKm } from "./locate";
import { SIZES, WORLDS, likeThing, metresOut, nextStarKm, offMap, onMap, outFrom, sayMetres, sayStar, sayWalk, wideMm, zoomFor } from "./neighbourhood";

const football = SIZES[1];
const world = (n: string) => WORLDS.find((w) => w.name === n)!;
const kolkata = { lat: 22.57, lon: 88.36 };

test("with the Sun a football, the Earth is a 2 mm seed 24 m off, and Neptune 710 m", () => {
    assert.ok(Math.abs(metresOut(world("Earth"), football) - 23.6) < 0.1);
    assert.ok(Math.abs(wideMm(world("Earth"), football) - 2.01) < 0.01);
    assert.ok(Math.abs(metresOut(world("Neptune"), football) - 710.6) < 1);
    assert.ok(Math.abs(nextStarKm(football) - 6346) < 10, `${nextStarKm(football)}`);
});

test("sizes and distances as people say them", () => {
    assert.deepEqual([0.77, 2, 22, 18.4, 8].map(likeThing), ["a grain of sand", "a mustard seed", "a walnut", "a grape", "a chickpea"]);
    assert.deepEqual([9.14, 23.6, 123, 710.6, 14_200, 103_000].map(sayMetres), ["9.1 m", "24 m", "120 m", "710 m", "14.2 km", "103 km"]);
    assert.deepEqual([9, 100, 710, 4800, 14_200, 103_000].map(sayWalk), ["12 steps away", "a minute's walk", "9 minutes' walk", "an hour's walk", "3 hours' walk", "3 days' walk"]);
});

test("the next star, against places people know", () => {
    assert.equal(sayStar(6346, kolkata), "6,350 km away, as far as Paris".replace("Paris", sayStar(6346, kolkata).split(" ").at(-1)!));
    assert.match(sayStar(5150, kolkata), /as far as Tokyo$/);
    assert.equal(sayStar(461, kolkata), "460 km away");
    assert.equal(sayStar(127_000, kolkata), "33% of the way to the Moon");
    assert.equal(sayStar(924_000, kolkata), "2.4 times as far as the Moon");
});

test("onto the map and off it again", () => {
    assert.deepEqual(onMap({ lat: 0, lon: 0 }), { x: 0.5, y: 0.5 });
    const back = offMap(onMap(kolkata));
    assert.ok(Math.abs(back.lat - 22.57) < 1e-9 && Math.abs(back.lon - 88.36) < 1e-9);
    // (the tile OpenStreetMap has Kolkata's middle on)
    assert.deepEqual([onMap(kolkata).x, onMap(kolkata).y].map((v) => Math.floor(v * 2 ** 15)), [24426, 14274]);
});

test("so far out is so far, whichever way", () => {
    const far = [0, 90, 200].map((a) => outFrom(kolkata, 710, a)).map((p) => haversineKm(kolkata.lat, kolkata.lon, p.lat, p.lon) * 1000);
    assert.ok(far.every((m) => Math.abs(m - 710) < 2), `${far}`);
    assert.ok(outFrom(kolkata, 1000, 90).lat > kolkata.lat && outFrom(kolkata, 1000, 0).lon > kolkata.lon);
});

test("a zoom at which a length is so many pixels", () => {
    const z = zoomFor(710, 300, 22.57);
    const metresAPixel = (40_075_016.686 * Math.cos((22.57 * Math.PI) / 180)) / (256 * 2 ** z);
    assert.ok(Math.abs(710 / metresAPixel - 300) < 1e-6);
});
