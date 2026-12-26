import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { NextResponse } from "next/server";
import { brake, clientIp, limited, readJson, refuseUnlessAdmin, salt } from "./guard";

// The guard with a store behind it, as on the live site. The store here only counts, and can be made to fail.
const from = (headers: Record<string, string>, body?: string) => new Request("https://x.test/", { method: "POST", headers, body });
const sent: { url: string; body: (string | number)[] | (string | number)[][] }[] = [];
let counts: Record<string, number> = {};
let broken = false;

beforeEach(() => {
    process.env.KV_REST_API_URL = "https://store.test";
    process.env.KV_REST_API_TOKEN = "a token";
    [sent.length, counts, broken] = [0, {}, false];
    mock.method(globalThis, "fetch", async (url: string, init: { body: string }) => {
        const body = JSON.parse(init.body);
        sent.push({ url, body });
        if (broken) throw new Error("down");
        if (!url.endsWith("/pipeline")) return NextResponse.json({ result: 1 });
        const key = body[1][1];
        counts[key] = (counts[key] ?? 0) + 1;
        return NextResponse.json([{ result: "OK" }, { result: counts[key] }]);
    });
});
afterEach(() => {
    mock.restoreAll();
    for (const k of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "GUESTBOOK_SALT", "GUESTBOOK_ADMIN_KEY"]) delete process.env[k];
});

test("the limit is counted in the store, for as long as it lasts, and never under the visitor's address", async () => {
    const tries = [];
    for (const ip of ["7.7.7.7", "7.7.7.7", "7.7.7.7", "8.8.8.8"]) tries.push(await limited(from({ "x-forwarded-for": ip }), "t", 2, 60));
    assert.deepEqual(tries, [false, false, true, false]);
    const [set, incr] = sent[0].body as (string | number)[][];
    assert.match(String(set[1]), /^rl:t:[0-9a-f]{16}$/);
    assert.deepEqual([set, incr], [["SET", set[1], 0, "EX", 60, "NX"], ["INCR", set[1]]]);
    assert.ok(!JSON.stringify(sent).includes("7.7.7.7"));
});

test("with the store down, the limit still holds", async () => {
    broken = true;
    const tries = [];
    for (let i = 0; i < 3; i++) tries.push(await limited(from({ "x-forwarded-for": "9.9.9.9" }), "down", 2, 60));
    assert.deepEqual(tries, [false, false, true]);
});

test("the right admin key wipes its wrong tries, even with the store down after", async () => {
    process.env.GUESTBOOK_ADMIN_KEY = "right";
    assert.equal(await refuseUnlessAdmin(from({ "x-forwarded-for": "6.6.6.6" }), "right"), null);
    const last = sent.at(-1)!;
    assert.equal(last.body[0], "DEL");
    assert.match(String(last.body[1]), /^rl:admin:[0-9a-f]{16}$/);
    broken = true;
    assert.equal(await refuseUnlessAdmin(from({ "x-forwarded-for": "6.6.6.7" }), "right"), null);
    const no = await refuseUnlessAdmin(from({ "x-forwarded-for": "6.6.6.8" }), 5);
    assert.deepEqual([no?.status, await no?.json()], [401, { error: "Rejected." }]);
});

test("addresses are salted with the salt, or with a secret the server has", () => {
    assert.equal(salt(), "a token");
    process.env.GUESTBOOK_SALT = "the salt";
    assert.equal(salt(), "the salt");
});

test("where a request came from: the first address of the list", () => {
    assert.deepEqual([{ "x-forwarded-for": " 1.2.3.4 , 10.0.0.1" }, { "x-real-ip": " 5.6.7.8 " }, {}].map((h) => clientIp(from(h as Record<string, string>))), ["1.2.3.4", "5.6.7.8", "unknown"]);
});

test("the brake lets go when its time is up", () => {
    mock.timers.enable({ apis: ["Date"], now: 1000 });
    const go = () => brake(from({ "x-forwarded-for": "2.3.4.5" }), "later", 1, 60);
    const tries = [go(), go()];
    mock.timers.tick(59_000);
    tries.push(go());
    mock.timers.tick(2_000);
    tries.push(go());
    mock.timers.reset();
    assert.deepEqual(tries, [false, true, true, false]);
});

test("a body is read right up to its limit, and one said to be longer not at all", async () => {
    assert.equal(await readJson(from({}, "12345"), 5), 12345);
    assert.equal(await readJson(from({}, "123456"), 5), undefined);
    assert.equal(await readJson(from({ "content-length": "50" }, "1"), 5), undefined);
});
