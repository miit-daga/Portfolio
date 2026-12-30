import assert from "node:assert/strict";
import { test } from "node:test";
import { BRAKED, DOWN, DROPS, heightAt, leanAt, LOOKING, secondsAt, TEN_UP, togoAt } from "./descent";

const speed = (f: (t: number) => number, t: number) => (f(t + 0.01) - f(t - 0.01)) / 0.02;

test("the descent passes through ISRO's published heights and speeds", () => {
    assert.equal(Math.round(togoAt(0)), 28_520);
    assert.equal(Math.round(speed(togoAt, 0.01)), -336);
    assert.equal(Math.round(speed(heightAt, 0.01)), -59);
    assert.equal(Math.round(heightAt(BRAKED)), 800);
    assert.equal(Math.round(heightAt(BRAKED + 6)), 800);
    assert.equal(Math.round(heightAt(LOOKING + 5)), 150);
    assert.equal(Math.round(heightAt(DROPS)), 150);
    assert.equal(Math.round(heightAt(TEN_UP)), 10);
    assert.equal(heightAt(DOWN), 0);
    assert.equal(Math.round(togoAt(BRAKED)), 0);
});

test("it only ever comes down, nearer and more upright, and the scroll only moves it on", () => {
    let [t, h, d, a] = [-1, Infinity, Infinity, Infinity];
    for (let i = 0; i <= 2000; i++) {
        const now = secondsAt(i / 2000);
        assert.ok(now >= t && heightAt(now) <= h + 1e-6 && togoAt(now) <= d + 1e-6 && leanAt(now) <= a + 1e-6, `at ${i / 2000}`);
        [t, h, d, a] = [now, heightAt(now), togoAt(now), leanAt(now)];
    }
});

test("the last 10 m go by at about a metre a second", () => {
    assert.ok(Math.abs(speed(heightAt, TEN_UP + 4) + 10 / 9) < 1e-6);
});
