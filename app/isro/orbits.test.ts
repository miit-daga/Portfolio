import assert from "node:assert/strict";
import { test } from "node:test";
import { json2satrec } from "satellite.js";
import { SATELLITES } from "@/lib/isro/satellites";
import { keepsPace, lapOf, loopOf, placeAt, starsTurn, toScene, whereAt, type Live } from "./orbits";

// (made up, but like the real ones: a low polar one, and one that keeps pace with the Earth, tilted 29 degrees)
const AT = "2026-12-30T00:00:00.000000";
const from = Date.parse(`${AT}Z`);
const make = (motion: number, tilt: number, e = 0.001): Live => {
    const omm = { OBJECT_NAME: "TEST", OBJECT_ID: "2026-001A", EPOCH: AT, MEAN_MOTION: motion, ECCENTRICITY: e, INCLINATION: tilt, RA_OF_ASC_NODE: 40, ARG_OF_PERICENTER: 0, MEAN_ANOMALY: 0, EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: "U", NORAD_CAT_ID: 99999, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 1, BSTAR: 0, MEAN_MOTION_DOT: 0, MEAN_MOTION_DDOT: 0 };
    return { sat: SATELLITES[0], rec: json2satrec(omm as never), periodMin: 1440 / motion };
};
const low = make(15.1, 97.5);
const high = make(1.0027, 29);

test("a satellite's orbit among the stars, turned as the Earth is, passes through where it is over the ground", () => {
    const lap = lapOf(low, from, 100);
    for (const k of [0, 25, 60]) {
        const t = from + (k / 100) * low.periodMin * 60_000;
        const over = toScene(whereAt(low.rec, new Date(t))!.ecf);
        const turned = lap[k].clone().applyAxisAngle(placeAt(90, 0), starsTurn(t));
        assert.ok(turned.distanceTo(over) < 1e-6, `at ${k}`);
    }
});

test("a lap closes on itself, and one that keeps pace with the Earth comes back over the same ground", () => {
    const lap = lapOf(low, from, 100);
    assert.ok(lap[0].distanceTo(lap[100]) < 0.02);
    assert.ok(!keepsPace(low) && keepsPace(high));
    const loop = loopOf(high, from, 100);
    assert.ok(loop[0].distanceTo(loop[100]) < 0.05);
    assert.ok(Math.max(...loop.map((p) => p.y)) > 3, "its figure-eight reaches well north");
});
