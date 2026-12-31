import assert from "node:assert/strict";
import { test } from "node:test";
import { farOff, KOLKATA, lookFrom, targets, towards, wind } from "./station";

test("a satellite straight overhead is straight up, and as far as it is high", () => {
    const l = lookFrom(KOLKATA, KOLKATA, 420);
    assert.ok(l.el > 89.9 && Math.abs(l.km - 420) < 0.01);
});

test("the two that keep pace with the Earth stand where a dish in Kolkata finds them, about 37,000 km off", () => {
    const l = targets(() => null).find((t) => t.id === "insat")!.look(new Date())!;
    assert.ok(l.el > 60 && l.el < 65, `${l.el}`);
    assert.equal(wind(l.az), "south");
    assert.ok(l.km > 36_000 && l.km < 38_000);
    const gsat = targets(() => null).find((t) => t.id === "gsat")!.look(new Date())!;
    assert.ok(gsat.el > 38 && gsat.el < 48, `${gsat.el}`);
    assert.equal(wind(gsat.az), "south-west");
});

test("the Sun's side is up at noon in Kolkata and down at midnight", () => {
    const aditya = targets(() => null).find((t) => t.id === "aditya")!;
    const [noon, midnight] = [new Date("2026-12-31T06:10:00Z"), new Date("2026-12-31T18:10:00Z")];
    assert.ok(Math.abs(aditya.look(noon)!.el - 44.3) < 1.5);
    assert.equal(wind(aditya.look(noon)!.az), "south");
    assert.ok(aditya.look(midnight)!.el < -40);
    const webb = targets(() => null).find((t) => t.id === "webb")!;
    assert.ok(webb.look(midnight)!.el > 40 && webb.look(noon)!.el < -40);
});

test("Voyager 1 is about as far as it is, and the ISS only when it's known", () => {
    const all = targets(() => null);
    const km = all.find((t) => t.id === "voyager")!.look(new Date("2026-12-31"))!.km;
    assert.ok(km > 25.5e9 && km < 26.3e9, farOff(km));
    assert.equal(all.find((t) => t.id === "iss")!.look(new Date()), null);
});

test("the same thing from another city: low over London, or under its horizon", () => {
    const london = targets(() => null, { lat: 51.5, lon: -0.12 });
    const gsat = london.find((t) => t.id === "gsat")!.look(new Date())!;
    assert.ok(gsat.el > 8 && gsat.el < 20, `${gsat.el}`);
    assert.ok(london.find((t) => t.id === "insat")!.look(new Date())!.el < 0);
});

test("the way to a city, and distances in words", () => {
    const london = towards(KOLKATA, { lat: 51.5, lon: -0.12 });
    assert.ok(Math.abs(london.km - 7960) < 40);
    assert.equal(wind(london.az), "north-west");
    assert.equal(wind(359), "north");
    assert.deepEqual([420.4, 36_871, 384_400, 1_500_000, 225e6, 25.93e9].map(farOff), ["420 km", "36,900 km", "384,400 km", "1.5 million km", "225 million km", "25.9 billion km"]);
});
