import assert from "node:assert/strict";
import { test } from "node:test";
import { startBackend } from "./backend";
import { ON_CALL, RUSH, SHIFT_S, mend, planShift, sayDown, strike, verdict } from "./on-call";
import { broken } from "./chaos";

const seeded = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test("a shift: something every few seconds, never the same twice running, gentle at first", () => {
    for (let s = 1; s < 40; s++) {
        const plan = planShift(seeded(s * 911));
        assert.ok(plan.length >= 8 && plan.length <= 16, `${plan.length}`);
        assert.ok(plan.every((d, i) => !i || (d.at > plan[i - 1].at + 2 && d.what !== plan[i - 1].what)));
        assert.ok(plan.slice(0, 2).every((d) => d.what !== "db" && d.what !== "slow"));
        assert.ok(plan[plan.length - 1].at < SHIFT_S - 4);
    }
});

/** A whole shift, by someone who takes so long to put each thing right. */
function work(reaction: number, seed: number) {
    const b = startBackend(seeded(seed));
    Object.assign(b.safety, ON_CALL);
    const run = (seconds: number, visitors = RUSH) => Array.from({ length: Math.round(seconds * 60) }, () => b.step(1 / 60, visitors));
    run(6);
    const [before, plan] = [{ ...b.totals }, planShift(seeded(seed))];
    const due: { at: number; what: "s1" | "s2" | "s3" | "cache" | "db" }[] = [];
    for (let t = 0; t < SHIFT_S; t += 0.1) {
        while (plan.length && plan[0].at <= t) {
            const { at, what } = plan.shift()!;
            strike(b, what);
            if (what !== "crowd") due.push({ at: at + reaction, what: what === "slow" ? "db" : what });
        }
        while (due.length && due[0].at <= t) mend(b, due.shift()!.what);
        run(0.1);
    }
    const [came, lost] = [b.totals.ok + b.totals.old + b.totals.failed - before.ok - before.old - before.failed, b.totals.failed - before.failed];
    return { answered: 1 - lost / came, fine: broken(b) === 0 };
}

test("being quick pays, and doing nothing doesn't", () => {
    const [quick, slow, never] = [1, 4, 999].map((r) => [3, 5, 8].reduce((s, seed) => s + work(r, seed).answered, 0) / 3);
    assert.ok(quick > 0.975, `quick ${quick}`);
    assert.ok(slow < quick - 0.08, `slow ${slow}`);
    assert.ok(never < 0.5, `never ${never}`);
    assert.equal(work(1, 3).fine, true);
});

test("pressing what's fine changes nothing", () => {
    const b = startBackend(seeded());
    assert.equal(mend(b, "db"), false);
    b.setSlow(true);
    assert.equal(mend(b, "db"), true);
    assert.deepEqual([b.slow(), b.up.db], [false, true]);
});

test("what it comes to", () => {
    assert.match(verdict(0.98), /as hands can do/);
    assert.match(verdict(0.4), /the news/);
    assert.deepEqual([0.9999, 0.999, 0.99, 0.9].map(sayDown), ["53 minutes", "9 hours", "4 days", "37 days"]);
});
