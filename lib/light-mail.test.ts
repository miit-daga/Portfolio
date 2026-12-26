import assert from "node:assert/strict";
import { test } from "node:test";
import { AU_KM, PROXIMA_KM, along, between, briefly, hasArrived, isDestination, kmAt, lasting, newId, readKept, travelMs, MAIL_ID, type Places } from "./light-mail";

const places: Places = { moon: 384_400, venus: 0.6 * AU_KM, mars: 1.2 * AU_KM, mercury: 1.4 * AU_KM, jupiter: 4.5 * AU_KM, saturn: 9.6 * AU_KM, uranus: 18.6 * AU_KM, neptune: 30 * AU_KM, pluto: 35 * AU_KM, voyager: 172 * AU_KM, proxima: PROXIMA_KM };

test("light takes as long as it does", () => {
    assert.ok(Math.abs(travelMs(384_400) - 1282) < 1);
    assert.ok(Math.abs(travelMs(AU_KM) / 1000 - 499) < 0.1);
    assert.equal(lasting(travelMs(PROXIMA_KM)), "4 years 90 days");
});

test("a message goes no farther than where it was sent", () => {
    const m = { at: 1000, arrives: 1000 + travelMs(places.moon) };
    assert.equal(kmAt(m, 0), 0);
    assert.ok(Math.abs(kmAt(m, 2000) - 299_792.458) < 0.01);
    assert.ok(Math.abs(kmAt(m, 1e12) - places.moon) < 0.01);
    assert.equal(hasArrived(m, m.arrives - 1), false);
    assert.equal(hasArrived(m, m.arrives), true);
});

test("the line runs from the Earth to the star, never back on itself", () => {
    const at = Object.values(places).map((km) => along(km, places.voyager));
    assert.deepEqual(at, [...at].sort((a, b) => a - b));
    assert.equal(along(0, places.voyager), 0);
    assert.ok(Math.abs(along(places.voyager, places.voyager) - 0.8) < 1e-9);
    assert.equal(along(PROXIMA_KM, places.voyager), 1);
});

test("what's just gone by, and what's next, only as far as it's going", () => {
    assert.deepEqual(between(0, places, "moon").passed, null);
    assert.equal(between(1e6, places, "saturn").passed, "moon");
    assert.equal(between(1e6, places, "saturn").next?.id, "mars");
    assert.equal(between(places.saturn, places, "saturn").next, null);
    // (nothing toward the Sun is on the way out, nor the other way about)
    assert.equal(between(places.mercury, places, "jupiter").passed, "mars");
    assert.deepEqual(between(1e6, places, "mercury"), { passed: null, next: { id: "venus", ms: travelMs(places.venus - 1e6) } });
});

test("times read as people say them", () => {
    assert.equal(lasting(1282), "1.3 seconds");
    assert.equal(lasting(61_000), "1 minute 1 second");
    assert.equal(lasting(3_600_000), "1 hour");
    assert.equal(lasting(86_400_000 + 7_200_000), "1 day 2 hours");
    assert.deepEqual([1204, 478_000, 4_639_000, 86_593_000, travelMs(PROXIMA_KM)].map(briefly), ["1.2 s", "8 min", "1 h 17 min", "1 day", "4.2 years"]);
});

test("only real destinations", () => {
    assert.deepEqual(["mars", "earth", "constructor", "", null, 3].filter(isDestination), ["mars"]);
});

test("one is read back as it was stored, and a damaged one not at all", () => {
    const kept = { id: "0a1b2c3d", name: "Asha", from: null, to: "mars", at: 1000, arrives: 2000, text: "hello" };
    assert.deepEqual(readKept(JSON.stringify(kept)), kept);
    const damaged = [{ id: 3 }, { name: null }, { text: null }, { to: "earth" }, { at: "1000" }, { arrives: null }].map((bad) => JSON.stringify({ ...kept, ...bad }));
    assert.deepEqual([...damaged, "null", "{", ""].map(readKept), Array(9).fill(null));
});

test("each gets a name of its own that a link can carry", () => {
    const ids = Array.from({ length: 50 }, newId);
    assert.ok(ids.every((id) => MAIL_ID.test(id)));
    assert.equal(new Set(ids).size, 50);
    assert.deepEqual(["0a1b2c3", "0a1b2c3d4", "0A1B2C3D", "0a1b2c3g"].filter((id) => MAIL_ID.test(id)), []);
});
