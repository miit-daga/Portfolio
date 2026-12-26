import assert from "node:assert/strict";
import { test } from "node:test";
import { ATOM, HAIR, NUCLEUS, asIndia, dotWidth, measure, packNucleus, sayWidth, stopsFor, viewAt } from "./dot";

const seeded = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test("it only ever goes in, on any screen, and each thing fits in its view", () => {
    for (const dot of [55e-6, 78e-6, 1e-4, 2.5e-4]) {
        const stops = stopsFor(dot);
        const views = Array.from({ length: 200 }, (_, i) => viewAt(stops, (i / 199) * (stops.length - 1)));
        assert.ok(views.slice(12).every((v, i) => v <= views[i + 11] * 1.6), "goes back out");
        assert.ok(stops.slice(3).every((s, i) => s.view < stops[i + 2].view));
        assert.ok(stops.slice(1).every((s) => s.name === "Nothing" || s.wide < s.view * 1.01));
        assert.ok(Math.abs(viewAt(stops, 4) / stops[4].view - 1) < 1e-9);
        stops.forEach((s) => assert.ok(!/[—–]/.test(s.says)));
    }
});

test("what's said about sizes is so", () => {
    assert.equal(Math.round(HAIR / 1e-7 / 50) * 50, 750); // "eight hundred would just reach across a hair"
    assert.ok(Math.abs(ATOM / NUCLEUS - 20_000) < 1500);
    assert.deepEqual([7.5e-5, 7.5e-6, 1e-7, 2.88e-10, 1.4e-14, 1.7e-15].map(sayWidth), ["75 µm", "7.5 µm", "100 nm", "290 pm", "14 fm", "1.7 fm"]);
});

test("as if the dot were as wide as India", () => {
    assert.deepEqual([1e-4, HAIR, 2e-6, 1e-7, ATOM, NUCLEUS].map((w) => asIndia(w, 1e-4)), ["2,900 km", "2,200 km", "59 km", "2.9 km", "8.4 m", "0.41 mm"]);
});

test("something round to measure by", () => {
    assert.deepEqual([1e-3, 2.3e-5, 6e-9].map((v) => sayWidth(measure(v))), ["200 µm", "5 µm", "1 nm"]);
});

test("the nucleus has everyone in it, none on top of another", () => {
    const all = packNucleus(seeded());
    assert.deepEqual([all.length, all.filter((n) => n.proton).length], [197, 79]);
    const near = Math.min(...all.flatMap((a, i) => all.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z))));
    assert.ok(near > 0.13, `${near}`);
    assert.ok(all.every((n) => Math.hypot(n.x, n.y, n.z) <= 0.92));
});

test("how wide a dot is, about", () => assert.deepEqual([dotWidth(3, true), dotWidth(2, false), dotWidth(1, false)], [55e-6, 1e-4, 2.5e-4]));

test("the pace never jumps, and it never turns back", () => {
    const stops = stopsFor(1e-4);
    const step = 1 / 400;
    const depth = Array.from({ length: 4001 }, (_, i) => Math.log(viewAt(stops, i * step)));
    const pace = depth.slice(1).map((d, i) => (d - depth[i]) / step);
    assert.ok(pace.every((p) => p <= 1e-9), "back out");
    pace.slice(1).forEach((p, i) => assert.ok(Math.abs(p - pace[i]) < 0.12, `at ${(i * step).toFixed(2)}: ${pace[i]} to ${p}`));
});
