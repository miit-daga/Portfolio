import assert from "node:assert/strict";
import { test } from "node:test";
import { FALL_S, RADIUS, THROUGH, conditions, fallenAt, isLand, KNOCK_S, SHAKE_DIES_KM, kmAt, knockAt, knockedTo, landOnBothEnds, otherSide, placeOf, secondsAt, speedAt, stopsFor, whereabouts } from "./dig";

const near = (v: number, to: number, by: number, what = "") => assert.ok(Math.abs(v - to) <= by, `${what} ${v}, not ${to}`);

test("the pull and the pressure are the reference model's", () => {
    near(conditions(0).pull, 9.82, 0.03, "at the ground");
    near(conditions(2891).pull, 10.68, 0.04, "at the core");
    near(conditions(5149.5).pull, 4.4, 0.05, "at the inner core");
    near(conditions(RADIUS).pull, 0, 0.01, "in the middle");
    near(conditions(2891).gpa, 135.8, 1.5, "at the core");
    near(conditions(5149.5).gpa, 328.9, 3, "at the inner core");
    near(conditions(RADIUS).gpa, 363.9, 4, "in the middle");
});

test("it only gets hotter on the way down, and it's the same on the way up", () => {
    const all = Array.from({ length: 100 }, (_, i) => conditions((i / 99) * RADIUS).celsius);
    assert.ok(all.every((c, i) => !i || c >= all[i - 1]));
    assert.equal(conditions(THROUGH - 4).celsius, conditions(4).celsius);
    near(conditions(4).celsius, 66, 0.1);
});

test("falling through takes 38 minutes, as Klotz worked out", () => {
    near(FALL_S / 60, 38.18, 0.15);
    near(speedAt(RADIUS), 9900, 100);
    assert.equal(speedAt(0), 0);
});

test("the clock and the fall agree, all the way", () => {
    for (const km of [0, 1, 40, 700, 6000, RADIUS, 9000, 12_700, THROUGH]) near(fallenAt(secondsAt(km)), km, 0.01, `${km} km`);
    // a kilometre from standing still takes 14 seconds
    near(secondsAt(1), 14.3, 0.2);
});

test("the other side is the other side", () => {
    assert.deepEqual(otherSide({ lat: 22.5, lon: 88.5 }), { lat: -22.5, lon: -91.5 });
    assert.deepEqual(otherSide({ lat: 40, lon: -74 }), { lat: -40, lon: 106 });
    assert.equal(isLand(otherSide({ lat: 22.57, lon: 88.36 })), false); // Kolkata: the Pacific
    assert.equal(isLand(otherSide({ lat: -30, lon: -65 })), true); // Argentina: China
    assert.equal(isLand({ lat: 23, lon: 79 }), true);
    assert.equal(whereabouts(otherSide({ lat: 51.5, lon: -0.1 })).startsWith("over"), false);
    assert.equal(whereabouts({ lat: -40, lon: -120 }), "in the South Pacific");
    // land a long way from any town isn't sea
    assert.equal(whereabouts({ lat: 23, lon: 10 }), "on dry land, far from anywhere");
    assert.equal(whereabouts({ lat: -85, lon: 40 }), "in Antarctica");
});

test("the stops go one way, and there's a place for every depth between", () => {
    for (const sea of [true, false]) {
        const stops = stopsFor(sea);
        assert.ok(stops.every((s, i) => !i || s.km > stops[i - 1].km));
        for (const km of [0, 0.05, 3, 100, 5000, RADIUS, 12_000, THROUGH]) near(kmAt(stops, placeOf(stops, km)), km, 1e-6);
        assert.equal(placeOf(stops, THROUGH), stops.length - 1);
        stops.forEach((s) => assert.ok(!/[—–]/.test(s.says + s.name)));
    }
});

test("a knock gets through as fast as earthquakes' waves are known to", () => {
    // (seismologists' own tables: straight through in 20 min 12 s; to the core, 4 min 16 s and 7 min 48 s)
    near(KNOCK_S, 1212, 4, "through");
    near(knockAt("push", 2891), 255.5, 2, "to the core, pushing");
    near(knockAt("shake", 2890), 467.8, 3, "to the core, shaking");
    // sideways, it dies where the iron is liquid
    near(SHAKE_DIES_KM, 2891, 1);
    assert.equal(knockedTo("shake", 5000), SHAKE_DIES_KM);
    near(knockedTo("push", knockAt("push", 5000)), 5000, 0.01);
    assert.equal(knockedTo("push", 5000), THROUGH);
});

test("most land has sea on the other side", () => {
    near(landOnBothEnds(), 0.15, 0.05);
});
