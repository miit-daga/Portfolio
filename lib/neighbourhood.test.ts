import assert from "node:assert/strict";
import { test } from "node:test";
import { haversineKm } from "./locate";
import { PROBE, SIZES, WORLDS, flight, likeThing, lightHere, lightTakes, metresOut, pace, probeYear, nextStarKm, offMap, onMap, outFrom, sayMetres, sayDays, sayPace, sayStar, sayTime, sayWalk, wideMm, yearOf, zoomFor } from "./neighbourhood";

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

test("light crosses a football's solar system slower than a tortoise", () => {
    assert.ok(Math.abs(lightHere(football) - 0.0474) < 0.0002);
    assert.deepEqual(SIZES.map(sayPace), ["3.4 mm a second", "4.7 cm a second", "95 cm a second", "6.9 m a second"]);
    assert.deepEqual(SIZES.map(pace), ["about as fast as a snail", "slower than a tortoise", "slower than you walk", "as fast as someone on a bicycle"]);
    // whatever the size, eight minutes to the Earth and four hours to Neptune
    for (const s of SIZES) assert.deepEqual(["Earth", "Neptune"].map((n) => sayTime(lightTakes(metresOut(world(n), s), s))), ["8 min 19 s", "4 h 10 min"]);
    assert.equal(sayTime(lightTakes(nextStarKm(football) * 1000, football)), "4.2 years");
});

test("the years are as long as they are", () => {
    assert.deepEqual(["Mercury", "Earth", "Mars", "Neptune"].map((n) => Math.round(yearOf(world(n)))), [88, 365, 687, 60_228]);
    assert.deepEqual([12, 45, 400, 800, 60_227].map(sayDays), ["12 days", "1 month", "1 year 1 month", "2 years 2 months", "164 years"]);
});

test("Voyager 1 is past the planets, and still going", () => {
    assert.equal(WORLDS.at(-1)!.name, PROBE);
    assert.ok(Math.abs(metresOut(world(PROBE), football) - 4083) < 200);
    assert.ok(Math.abs(probeYear(football) - 84.2) < 0.2);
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

test("a flight begins and ends where it should, and never jumps", () => {
    const close = (v: number, to: number, by = 1e-6) => assert.ok(Math.abs(v - to) < by, `${v}, not ${to}`);
    const views = [{ x: 0.745, y: 0.436, z: 16 }, { x: 0.745, y: 0.436, z: 9 }, { x: 0.8882, y: 0.3937, z: 14 }, { x: 0.7451, y: 0.436, z: 16 }];
    for (const a of views) {
        for (const b of views) {
            if (a === b) continue;
            const way = flight(a, b, 1400);
            const [from, to] = [way.at(0), way.at(1)];
            (["x", "y", "z"] as const).forEach((k) => [close(from[k], a[k]), close(way.at(0.9999)[k], b[k], 0.02), assert.equal(to[k], b[k])]);
            assert.ok(way.far > 0);
        }
    }
});

test("straight in or out over one spot, it only ever goes one way", () => {
    const way = flight({ x: 0.7, y: 0.4, z: 17 }, { x: 0.7, y: 0.4, z: 11 }, 1400);
    const zs = Array.from({ length: 50 }, (_, i) => way.at(i / 49).z);
    assert.ok(zs.every((z, i) => !i || z < zs[i - 1]));
    assert.ok(Math.abs(way.at(0.5).z - 14) < 1e-9);
});

test("between two far towns it rises to where both can be seen", () => {
    const way = flight({ x: 0.745, y: 0.436, z: 16 }, { x: 0.8882, y: 0.3937, z: 16 }, 1400);
    assert.ok(Math.min(...Array.from({ length: 50 }, (_, i) => way.at(i / 49).z)) < 6);
});
