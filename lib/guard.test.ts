import assert from "node:assert/strict";
import { test } from "node:test";
import { brake, readJson, refuseUnlessAdmin, sameSecret } from "./guard";

const from = (ip: string, body?: string) => new Request("https://x.test/", { method: "POST", headers: { "x-forwarded-for": ip }, body });

test("a request's JSON is read, up to its limit", async () => {
    assert.deepEqual(await readJson(from("a", '{"a":1}'), 20), { a: 1 });
    assert.equal(await readJson(from("a", "null"), 20), null);
    for (const body of [undefined, "", "{", `"${"x".repeat(50)}"`]) assert.equal(await readJson(from("a", body), 20), undefined);
});

test("the brake lets so many through, for each visitor apart", () => {
    const tries = Array.from({ length: 5 }, () => brake(from("1.1.1.1"), "t", 3, 60));
    assert.deepEqual(tries, [false, false, false, true, true]);
    assert.equal(brake(from("2.2.2.2"), "t", 3, 60), false);
    assert.equal(brake(from("1.1.1.1"), "other", 3, 60), false);
});

test("secrets match only when they're the same", () => {
    assert.ok(sameSecret("one key", "one key"));
    for (const wrong of ["", "one ke", "one key ", "One key"]) assert.ok(!sameSecret("one key", wrong));
});

test("the admin key: ten wrong tries, then none are looked at", async () => {
    process.env.GUESTBOOK_ADMIN_KEY = "the real one";
    assert.equal(await refuseUnlessAdmin(from("3.3.3.3"), "the real one"), null);
    const wrong = await Promise.all(Array.from({ length: 12 }, () => refuseUnlessAdmin(from("4.4.4.4"), "a guess")));
    assert.deepEqual(wrong.map((r) => r?.status).sort(), [...Array(10).fill(401), 429, 429]);
    assert.equal((await refuseUnlessAdmin(from("4.4.4.4"), "the real one"))?.status, 429);
    delete process.env.GUESTBOOK_ADMIN_KEY;
    assert.equal((await refuseUnlessAdmin(from("5.5.5.5"), ""))?.status, 401);
});
