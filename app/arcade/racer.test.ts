import assert from "node:assert/strict";
import { test } from "node:test";
import { LEVELS, fly, racer } from "./assist-sim";

// racer() is step() written again for speed, so the two are held to one answer:
// change one without the other and this fails
test("racer() says a shot arrives exactly when fly() does, on every mission", () => {
    let s = 7;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    let arrived = 0;
    for (const level of LEVELS) {
        const shoot = racer([level]);
        for (let i = 0; i < 80; i++) {
            const angle = rand() * Math.PI * 2;
            const power = 0.2 + rand() * 0.8;
            const t = i % 2 ? rand() * 60 : 0;
            const flown = fly(level, angle, power, t).state === "arrived";
            if (flown) arrived++;
            assert.equal(!!shoot(angle, power, t), flown, `${level.name}: angle ${angle}, power ${power}, t ${t}`);
        }
    }
    assert.ok(arrived > 20, `only ${arrived} shots arrived, too few to tell`);
});

test("several asks of one sky in one flight are each answered as flown alone", () => {
    const base = LEVELS[0];
    const asks = [base, { ...base, capture: 3 }, { ...base, arrive: { under: 9, as: "orbit" as const, craft: "The probe" } }];
    const shoot = racer(asks);
    const aim = Math.atan2(base.bodies[base.target].at![1] - base.bodies[base.start].at![1], base.bodies[base.target].at![0] - base.bodies[base.start].at![0]);
    for (let i = 0; i < 200; i++) {
        const angle = aim + ((i % 40) - 20) * 0.01;
        const power = 0.3 + Math.floor(i / 40) * 0.17;
        const alone = asks.reduce((got, level, k) => (fly(level, angle, power, 0).state === "arrived" ? got | (1 << k) : got), 0);
        assert.equal(shoot(angle, power, 0, 7), alone, `angle ${angle}, power ${power}`);
    }
});
