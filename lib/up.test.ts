import assert from "node:assert/strict";
import { test } from "node:test";
import { ACROSS, STOPS, airAt, eyeAt, kmAt, levelRound, onMap, overTown, pullAt, seesKm } from "./up";

const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not within ${by} of ${b}`);

test("the air is the standard atmosphere's", () => {
    near(airAt(0).left, 1, 1e-9, "ground");
    near(airAt(8.849).left, 0.31, 0.01, "Everest");
    near(airAt(11).left, 0.2234, 0.001, "11 km");
    near(airAt(20).left, 0.054, 0.001, "20 km");
    near(airAt(47).left, 0.001095, 0.00003, "47 km");
    near(airAt(11).celsius ?? 0, -56.5, 0.01, "cold at 11 km");
    assert.equal(airAt(100).celsius, null);
    assert.ok(airAt(400).left < 1e-9);
});

test("how far one sees, and how hard the Earth pulls", () => {
    near(seesKm(0.83), 103, 1, "from the tallest building");
    near(seesKm(420), 2270, 40, "from the space station");
    near(pullAt(420), 0.88, 0.005, "the pull at the space station");
});

test("the way up starts at the first stop, ends at the Moon, and only goes up", () => {
    assert.equal(kmAt(0), STOPS[0].km);
    near(kmAt(STOPS.length - 1), 384400, 1e-6, "the Moon");
    for (let u = 0.1; u <= STOPS.length - 1; u += 0.1) assert.ok(kmAt(u) > kmAt(u - 0.1));
});

test("the town stays in sight, under the middle, all the way", () => {
    for (let u = 0; u <= STOPS.length - 1; u += 0.25) {
        const y = overTown(eyeAt(kmAt(u)), 0);
        assert.ok(y !== null && y <= 1e-9 && y > -0.75, `at ${kmAt(u).toFixed(1)} km it's at ${y}`);
    }
});

test("a level of tiles has its place near the middle", () => {
    const kolkata = { lat: 22.5726, lon: 88.3639 };
    near(onMap(kolkata).x * 2 ** 14, 12213.5, 1, "tile x at zoom 14");
    near(onMap(kolkata).y * 2 ** 14, 7134, 4, "tile y at zoom 14");
    for (let z = 6; z <= 14; z++) {
        const { at, x0 } = levelRound(kolkata, z);
        assert.ok(Math.abs(at.x - 0.5) <= 0.5 / ACROSS + 1e-9 && Math.abs(at.y - 0.5) <= 0.5 / ACROSS + 1e-9, `zoom ${z}`);
        assert.equal(x0, Math.round(x0));
    }
});
