import assert from "node:assert/strict";
import { test } from "node:test";
import { nextOver } from "./eclipse";
import { crossingOf, middleAt } from "./eclipse-shadow";
import { eyeOver, onDisc, placeOf, arrowTo, underPoint } from "./globe-view";

const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not within ${by} of ${b}`);

test("2 August 2027: its middle is where NASA has it, and total", () => {
    // greatest eclipse 10:06:50 UT at 25.5° N, 33.2° E (Espenak)
    const m = middleAt(Date.UTC(2027, 7, 2, 10, 6, 50));
    assert.ok(m);
    near(m.lat, 25.5, 0.15, "lat");
    near(m.lon, 33.2, 0.25, "lon");
    assert.equal(m.total, true);
});

test("6 February 2027 is a ring, not total", () => {
    // greatest eclipse 15:59:32 UT at 31.3° S, 48.5° W
    const m = middleAt(Date.UTC(2027, 1, 6, 15, 59, 32));
    assert.ok(m);
    near(m.lat, -31.3, 0.2, "lat");
    near(m.lon, -48.5, 0.3, "lon");
    assert.equal(m.total, false);
});

test("the whole crossing, from Kolkata: hours long, with its path from Spain's side to the Indian Ocean", () => {
    const kolkata = { lat: 22.57, lon: 88.36 };
    const [e] = nextOver(kolkata, new Date("2027-07-01"), 1);
    const { whole, path, heart } = crossingOf(e, kolkata);
    const [from, to] = [whole.frames[0].t, whole.frames[whole.frames.length - 1].t];
    // (it touches the Earth from 7:30 to 12:44 UT)
    near((from - Date.UTC(2027, 7, 2, 7, 30)) / 60_000, 0, 5, "first touch, in minutes");
    near((to - Date.UTC(2027, 7, 2, 12, 44)) / 60_000, 0, 5, "last touch, in minutes");
    assert.ok(from < e.peak && e.peak < to);
    assert.ok(path[0].lon < -25 && path[path.length - 1].lon > 70);
    near(heart.lat, 25.5, 1, "heart lat");
});

test("one whose middle misses the Earth has no path", () => {
    assert.equal(middleAt(Date.UTC(2029, 0, 14, 17, 13)), null); // partial only
});

test("a place on the globe and back", () => {
    const eye = eyeOver({ lat: 25, lon: 33 });
    const kolkata = { lat: 22.57, lon: 88.36 };
    const at = onDisc(eye, kolkata);
    assert.ok(at && at.x > 0.6);
    const back = underPoint(eye, at.x, at.y);
    assert.ok(back);
    near(back.lat, kolkata.lat, 1e-6, "lat");
    near(back.lon, kolkata.lon, 1e-6, "lon");
    assert.equal(onDisc(eye, { lat: -25, lon: -147 }), null);
    assert.equal(underPoint(eye, 0.9, 0.9), null);
    near(placeOf(arrowTo({ lat: -40, lon: 170 })).lon, 170, 1e-9, "lon");
});
