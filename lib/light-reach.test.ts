import assert from "node:assert/strict";
import { test } from "node:test";
import * as A from "astronomy-engine";
import { AU_KM, LIGHT_KM_S } from "./light-mail";
import { placesAt, reach } from "./light-reach";

const now = new Date("2026-12-26T12:00:00Z");

test("light meets each where it will be by then", () => {
    const e = A.HelioVector(A.Body.Earth, now);
    for (const [b, km] of [[A.Body.Mars, placesAt(now).mars], [A.Body.Neptune, placesAt(now).neptune]] as const) {
        const then = A.HelioVector(b, new Date(now.getTime() + (km / LIGHT_KM_S) * 1000));
        assert.ok(Math.abs(Math.hypot(then.x - e.x, then.y - e.y, then.z - e.z) * AU_KM - km) < 1);
    }
});

test("something running away is farther than it looks, by what it covers meanwhile", () => {
    const away = 17; // km a second, straight out from the Earth
    const e = A.HelioVector(A.Body.Earth, now);
    const far = 2.59e10;
    const at = (t: Date) => ({ x: e.x + (far + ((t.getTime() - now.getTime()) / 1000) * away) / AU_KM, y: e.y, z: e.z });
    assert.ok(Math.abs(reach(at, now) - far / (1 - away / LIGHT_KM_S)) < 30);
});

test("the distances are about what they should be", () => {
    const p = placesAt(now);
    assert.ok(p.moon > 356_000 && p.moon < 407_000);
    assert.ok(Math.abs(p.voyager / AU_KM - 173.5) < 1.2);
});

test("Voyager 1 goes on out, 3.565 AU a year, toward Ophiuchus", () => {
    const later = placesAt(new Date("2036-12-26T12:00:00Z"));
    assert.ok(Math.abs((later.voyager - placesAt(now).voyager) / AU_KM - 35.65) < 0.05);
    // (seen from the Earth it's nearest in June, when we're on its side of the Sun)
    const june = placesAt(new Date("2027-06-11T12:00:00Z")).voyager / AU_KM;
    assert.ok(Math.abs(june - (172.76 + 1.63 - Math.cos((35.16 * Math.PI) / 180))) < 0.05);
});
