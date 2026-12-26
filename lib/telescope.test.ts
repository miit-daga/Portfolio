import assert from "node:assert/strict";
import { test } from "node:test";
import * as A from "astronomy-engine";
import { altOf, apart, azOf, behind, bodyAt, issAt, later, levelAt, onScreen, shortWay, starAt, steadied, through, toward, wayTo, windOf, type Turn, type V3 } from "./telescope";

const near = (a: V3, b: V3, within = 1e-9) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < within, `${a} is not ${b}`);
const [EAST, NORTH, UP, SOUTH, WEST]: V3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0]];

test("compass and height, and back", () => {
    near(toward(90, 0), EAST);
    near(toward(0, 90), UP);
    const v = toward(215, 40);
    assert.deepEqual([azOf(v), altOf(v)].map(Math.round), [215, 40]);
    assert.deepEqual([shortWay(350, 10), shortWay(10, 350), shortWay(0, 180)], [20, -20, -180]);
    assert.deepEqual([0, 44, 91, 350].map(windOf), ["north", "north-east", "east", "north"]);
});

test("a phone lying flat looks down; stood up, at the horizon; tipped back, up", () => {
    near(behind({ alpha: 0, beta: 0, gamma: 0 }, 0, 0).ahead, [0, 0, -1]);
    const upright = behind({ alpha: 0, beta: 90, gamma: 0 }, 0, 0);
    near(upright.ahead, NORTH);
    near(upright.up, UP);
    near(upright.right, EAST);
    assert.equal(Math.round(altOf(behind({ alpha: 0, beta: 130, gamma: 0 }, 0, 0).ahead)), 40);
});

test("turned to the left it looks west; on its side, the top of the picture is still up", () => {
    near(behind({ alpha: 90, beta: 90, gamma: 0 }, 0, 0).ahead, WEST);
    near(behind({ alpha: 0, beta: 90, gamma: 0 }, 0, 180).ahead, SOUTH);
    // (its own left edge at the bottom: turned a quarter anticlockwise, which the browser calls 90)
    const side = behind({ alpha: 90, beta: 0, gamma: -90 }, 90, 0);
    near(side.up, UP);
    near(side.right, [side.ahead[1], -side.ahead[0], 0]);
});

test("a level view has the horizon level, and puts what's ahead in the middle", () => {
    const b = levelAt(120, 35);
    assert.ok(Math.abs(b.right[2]) < 1e-12);
    near(b.ahead, toward(120, 35));
    const view = { w: 400, h: 800, slope: 0.7 };
    const at = onScreen(toward(120, 35), b, view);
    assert.deepEqual([Math.round(at.x), Math.round(at.y), Math.round(at.front)], [200, 400, 1]);
    assert.ok(onScreen(toward(130, 35), b, view).x > 200);
    assert.ok(onScreen(toward(120, 45), b, view).y < 400);
    assert.ok(onScreen(toward(300, -35), b, view).front < 0);
    assert.ok(Math.abs(wayTo(toward(120, 80), b) + Math.PI / 2) < 1e-6);
});

test("steadying goes partway there, and stays square", () => {
    const [from, to] = [levelAt(10, 0), levelAt(30, 0)];
    const b = steadied(from, to, 0.5);
    assert.ok(Math.abs(azOf(b.ahead) - 20) < 0.01);
    assert.ok(Math.abs(b.right[0] * b.up[0] + b.right[1] * b.up[1] + b.right[2] * b.up[2]) < 1e-12);
});

const here = new A.Observer(22.57, 88.36, 0);
const turnAt = (t: Date): Turn => {
    const r = A.Rotation_EQJ_HOR(t, here).rot;
    return [[-r[0][1], -r[1][1], -r[2][1]], [r[0][0], r[1][0], r[2][0]], [r[0][2], r[1][2], r[2][2]]];
};

test("the pole star stands north, as high as the latitude, all night", () => {
    const t = turnAt(new Date("2026-12-26T15:00:00Z"));
    const polaris = starAt(37.95, 89.26);
    const heights = [0, 4, 9].map((h) => altOf(through(later(t, h), polaris)));
    assert.ok(heights.every((h) => Math.abs(h - 22.57) < 1));
});

test("hours on, the turned sky is where the ephemeris says it will be", () => {
    const at = new Date("2026-12-26T15:00:00Z");
    const [t, then] = [turnAt(at), turnAt(new Date(at.getTime() + 6 * 3_600_000))];
    const sirius = starAt(101.287, -16.716);
    // (it's turned about the pole of 2000, which has moved a sixth of a degree since: less than half the Moon's width)
    assert.ok(apart(through(later(t, 6), sirius), through(then, sirius)) < 0.2);
    assert.ok(apart(through(t, sirius), through(then, sirius)) > 60);
});

test("a planet goes from where it is to where it will be; the Station along its track, and then it's lost", () => {
    const b = { name: "Moon" as const, now: [10, 0] as [number, number], later: [23, 0] as [number, number], km: 1, lit: 1, among: "Pisces" };
    assert.ok(apart(bodyAt(b, 0), starAt(10, 0)) < 1e-6);
    assert.ok(apart(bodyAt(b, 12), starAt(16.5, 0)) < 0.01);
    const iss = { every: 1000, track: [[0, 10, 900], [20, 10, 700]] as [number, number, number][] };
    const half = issAt(iss, 500)!;
    assert.deepEqual([Math.round(azOf(half.v)), half.km], [10, 800]);
    assert.deepEqual([issAt(iss, 1000), issAt(null, 0)], [null, null]);
});
