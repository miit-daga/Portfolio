import assert from "node:assert/strict";
import { test } from "node:test";
import { broken, mendAll, mischief } from "./chaos";
import { QUEUE, startBackend, type Backend, type Part, type Safety } from "./backend";

const seeded = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const run = (b: Backend, seconds: number, visitors = 60) => Array.from({ length: Math.round(seconds * 60) }, () => b.step(1 / 60, visitors));
const start = (safety: Partial<Safety> = {}) => {
    const b = startBackend(seeded());
    Object.assign(b.safety, safety);
    run(b, 8);
    b.hear();
    return b;
};
const after = (b: Backend, off: Part[], seconds: number, visitors = 60) => {
    off.forEach(b.flip);
    run(b, seconds, visitors);
    return b.recent();
};

test("left alone it answers everyone, quickly", () => {
    const b = start();
    const { answered, slow, perSecond } = b.recent();
    assert.equal(answered, 1);
    assert.ok(slow > 0.05 && slow < 0.35, `${slow}`);
    assert.ok(Math.abs(perSecond - 60) < 3, `${perSecond}`);
    assert.deepEqual(b.hear(), []);
});

test("nobody is lost track of: everyone who came was answered, turned away, or is still inside", () => {
    const b = start();
    after(b, ["s2", "db"], 10, 120);
    const { came, ok, old, failed } = b.totals;
    assert.equal(came, ok + old + failed + b.requests().filter((r) => !r.end).length);
});

test("a server gone is noticed within two or three seconds, and the others take over", () => {
    const b = start();
    const { answered } = after(b, ["s1"], 7);
    assert.deepEqual(b.hear().map((n) => n.kind), ["off", "noticed"]);
    assert.equal(b.trusted.s1, false);
    assert.equal(answered, 1);
    b.flip("s1");
    run(b, 2);
    assert.equal(b.trusted.s1, true);
});

test("trying another server saves those sent to a dead one before it's noticed", () => {
    const lost = (retry: boolean) => {
        const b = start({ retry });
        const before = b.totals.failed;
        after(b, ["s1"], 3);
        return b.totals.failed - before;
    };
    // (what it was in the middle of is lost either way)
    assert.ok(lost(true) < 15, `${lost(true)}`);
    assert.ok(lost(false) > lost(true) + 20, `${lost(false)}`);
});

test("with the database gone and nothing to stop them, all the workers wait for it, and even what's cached can't be had", () => {
    const b = start({ breaker: false });
    const { answered } = after(b, ["db"], 12, 90);
    assert.ok(answered < 0.75, `${answered}`);
    assert.ok(b.hear().some((n) => n.kind === "stuck"));
    assert.equal(b.load("s1"), 1);
    // (and those behind them fill the waiting rooms, and no more)
    assert.ok(b.queued("s1") > QUEUE * 0.8 && b.queued("s1") <= QUEUE, `${b.queued("s1")}`);
});

test("the breaker stops the waiting: the cache goes on answering, and the rest get an old copy", () => {
    const b = start({ breaker: true });
    const { answered, old } = after(b, ["db"], 14, 90);
    // (said once, though it goes on being tried)
    assert.equal(b.hear().filter((n) => n.kind === "tripped").length, 1);
    assert.ok(answered > 0.8, `${answered}`);
    assert.ok(old > 0.1, `${old}`);
});

test("without the cache, a busy day is too much for the database", () => {
    const b = start({ breaker: false });
    assert.ok(after(b, [], 6, 170).answered > 0.99);
    assert.ok(after(b, ["cache"], 12, 170).answered < 0.9);
});

test("with no server at all, nobody's answered; once they're back, everyone is", () => {
    const b = start();
    assert.ok(after(b, ["s1", "s2", "s3"], 7).answered < 0.05);
    assert.ok(b.hear().some((n) => n.kind === "nobody"));
    (["s1", "s2", "s3"] as const).forEach(b.flip);
    run(b, 9);
    assert.equal(b.recent().answered, 1);
    assert.equal(b.hear().at(-1)?.kind, "calm");
});

test("a database that's only slow is as bad as a dead one, unless the site stops asking", () => {
    const slowed = (safety: Partial<Safety>) => {
        const b = start(safety);
        b.setSlow(true);
        run(b, 14, 100);
        return b;
    };
    const [bare, ready] = [slowed({ retry: false, breaker: false }), slowed({})];
    assert.ok(bare.recent().answered < 0.8, `${bare.recent().answered}`);
    assert.ok(ready.recent().answered > 0.85, `${ready.recent().answered}`);
    assert.equal(ready.hear().filter((n) => n.kind === "tripped").length, 1);
    ready.setSlow(false);
    run(ready, 12);
    assert.equal(ready.recent().answered, 1);
    assert.ok(ready.hear().some((n) => n.kind === "mended"));
});

test("one visit can be followed from door to door", () => {
    const b = start();
    const mine = b.visit();
    run(b, 6);
    assert.equal(mine.end, "ok");
    assert.equal(mine.trail?.[0], "lb");
    assert.match(String(mine.trail?.[1]), /^s[123]$/);
    assert.equal(mine.trail?.[2], "cache");
    assert.equal(mine.trail?.at(-1), "out");
    assert.ok(mine.took !== undefined && mine.took > 0.02 && mine.took < 0.5, `${mine.took}`);
    (["s1", "s2", "s3"] as const).forEach(b.flip);
    run(b, 4);
    const lost = b.visit();
    run(b, 2);
    assert.deepEqual([lost.end, lost.trail], ["failed", ["lb", "out"]]);
});

test("chaos breaks one thing at a time, never more than two, and mends them", () => {
    const b = start();
    const random = seeded(3);
    let most = 0;
    for (let i = 0; i < 200; i++) {
        mischief(b, random);
        run(b, 0.2);
        most = Math.max(most, broken(b));
    }
    assert.equal(most, 2);
    while (broken(b)) mendAll(b);
    assert.deepEqual([broken(b), b.slow()], [0, false]);
});

test("one sent on from a server with a full queue isn't told it was dead", () => {
    const b = start({ retry: true });
    b.flip("db");
    const full = Array.from({ length: 1200 }).some(() => {
        b.step(1 / 60, 600);
        return b.requests().some((r) => r.tries > 0 && r.full);
    });
    assert.ok(full);
});
