import assert from "node:assert/strict";
import { test } from "node:test";
import { FILM, frameAt, STOPS } from "./film";
import { MISSIONS } from "./missions";
import { wayOf } from "./replay-ways";

test("the film only moves on, and each close view comes and goes under the far one", () => {
    let [p, q] = [0, 0];
    const rides = new Set<number>();
    let last = frameAt(0);
    for (let s = 0; s <= FILM; s += 0.004) {
        const f = frameAt(s);
        assert.ok(f.p >= p && (f.q ?? 0) >= q && f.left >= 0 && f.left <= 1, `at ${s}`);
        assert.ok(s === 0 || f.p - p < 0.01, `a skip at ${s}`);
        // (nothing appears or goes at once: the far view covers it whenever what's close changes)
        if (f.ride?.i !== last.ride?.i || (f.q === undefined) !== (last.q === undefined)) assert.ok(Math.min(f.left, last.left) > 0.95, `a cut at ${s}`);
        if (f.ride) rides.add(f.ride.i);
        [p, q, last] = [f.p, f.q ?? 0, f];
    }
    assert.equal(rides.size, 5);
    assert.equal(q, 1);
});

test("the words follow each other without overlapping, to the end", () => {
    STOPS.forEach(({ at: [from, to], title }, i) => {
        assert.ok(to - from > 0.4, title);
        if (i) assert.ok(from >= STOPS[i - 1].at[1] - 0.001, `${title} begins before the last one ends`);
    });
    assert.equal(STOPS[STOPS.length - 1].at[1], FILM);
});

test("every step of the replay has a way, and its orbit's low and high points are the published ones", () => {
    for (const m of MISSIONS) {
        for (const st of m.steps) {
            const way = wayOf(st, true);
            assert.ok(way, `${m.name}: ${st.title}`);
            if (st.scene !== "earth" || !st.orbit) continue;
            const far = way.points.map(([x, y]) => Math.hypot(x, y) * 1000 - 6371);
            assert.ok(Math.abs(Math.min(...far) - st.orbit[0]) < 1 && Math.abs(Math.max(...far) - st.orbit[1]) < 2, `${m.name}: ${st.title}`);
        }
    }
});
