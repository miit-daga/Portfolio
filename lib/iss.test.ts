import { mock, test } from "node:test";
import assert from "node:assert/strict";

// a pretend browser: enough of window, document and fetch
const win = new EventTarget();
const doc = Object.assign(new EventTarget(), { hidden: false });
Object.assign(globalThis, { window: win, document: doc });
let asked = 0;
let up = false;
globalThis.fetch = (async () => {
    asked++;
    if (!up) throw new TypeError("offline");
    return { ok: true, json: async () => ({ latitude: 1, longitude: 2, altitude: 420, velocity: 27600 }) };
}) as unknown as typeof fetch;

const settle = async () => {
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
};
const pass = async (seconds: number) => {
    for (let i = 0; i < seconds; i++) {
        mock.timers.tick(1000);
        await settle();
    }
};

test("a failing service is asked less and less, and at once again when the line is back", async () => {
    const { subscribeIss } = await import("./iss");
    mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
    let told = 0;
    const stop = subscribeIss(15_000, () => told++);
    await pass(1);
    assert.equal(asked, 1); // the first ask: at once
    await pass(60);
    assert.equal(asked, 3); // after 15 s, then 30 more
    await pass(3600);
    assert.ok(asked < 20, `${asked} asks in an hour`);

    const before = asked;
    up = true;
    win.dispatchEvent(new Event("online"));
    await pass(1);
    assert.equal(asked, before + 1);
    assert.equal(told, 1);
    await pass(60);
    assert.equal(asked, before + 5); // the usual pace again
    stop();
});
