import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { carried, daysIn, meantBy, momentOf, moonSaid, onMars, starFor, yearsSince, type BirthStar } from "./birthday";
import { skyOver } from "./sky-over";
import { altOf, bodyAt, through } from "./telescope";

const stars: Record<string, BirthStar> = JSON.parse(readFileSync("public/sky/birthday-stars.json", "utf8"));
const iso = (d: Date) => d.toISOString().slice(0, 16);

test("a clock's reading becomes the moment it was, wherever and whenever that clock was", () => {
    assert.equal(iso(momentOf("1999-05-14", "21:30", "Asia/Kolkata")), "1999-05-14T16:00");
    assert.equal(iso(momentOf("2001-07-01", "08:00", "America/New_York")), "2001-07-01T12:00");
    assert.equal(iso(momentOf("2001-01-01", "08:00", "America/New_York")), "2001-01-01T13:00");
    // (India's clocks were an hour ahead during the war)
    assert.equal(iso(momentOf("1943-06-01", "12:00", "Asia/Kolkata")), "1943-06-01T05:30");
});

test("ages, here and on Mars, and how far that is round the Sun", () => {
    const [born, now] = [new Date("2000-01-01T00:00:00Z"), new Date("2026-01-01T00:00:00Z")];
    assert.ok(Math.abs(yearsSince(born, now) - 26) < 0.01);
    assert.ok(Math.abs(carried(born, now) / 1e9 - 24.44) < 0.05);
    const mars = onMars(born, now);
    assert.equal(mars.age, 13);
    assert.equal(iso(mars.next).slice(0, 7), "2026-05");
});

test("each age has its star, about as far in light-years; the very young have none yet", () => {
    const ages = Array.from({ length: 119 }, (_, i) => i + 6);
    const off = ages.map((a) => Math.abs((starFor(a, stars)?.[5] ?? 0) - a));
    assert.ok(Math.max(...off) < 4, `${Math.max(...off)}`);
    assert.deepEqual([25, 9, 37].map((a) => starFor(a, stars)?.[0]), ["Vega", "Sirius", "Arcturus"]);
    assert.equal(starFor(2, stars), null);
});

test("the Moon by its name", () => {
    assert.deepEqual([0, 90, 180, 270, 359, -90].map(moonSaid), ["a new Moon", "a half Moon, growing", "a full Moon", "a half Moon, shrinking", "a new Moon", "a half Moon, shrinking"]);
});

test("the sky of a day long gone: at the eclipse of 11 August 1999 the Sun and the Moon stood together over Bucharest", () => {
    const sky = skyOver(new Date("1999-08-11T11:07:00Z"), { lat: 44.43, lon: 26.1 });
    const [sun, moon] = ["Sun", "Moon"].map((n) => through(sky.turn, bodyAt(sky.bodies.find((b) => b.name === n)!, 0)));
    assert.ok(Math.hypot(sun[0] - moon[0], sun[1] - moon[1], sun[2] - moon[2]) < 0.004);
    assert.ok(altOf(sun) > 55 && altOf(sun) < 62);
});

test("the days in a month, in leap years and out of them", () => {
    assert.deepEqual([daysIn(2000, 2), daysIn(1900, 2), daysIn(1999, 2), daysIn(1999, 4), daysIn(1999, 12)], [29, 28, 28, 30, 31]);
});

test("a dial goes to what's being typed, letter by letter", () => {
    const years = Array.from({ length: 127 }, (_, i) => String(1900 + i));
    assert.deepEqual(["1", "19", "199", "1999", "3"].map((t) => years[meantBy(t, years)] ?? "none"), ["1900", "1900", "1990", "1999", "none"]);
    const days = Array.from({ length: 31 }, (_, i) => String(i + 1));
    assert.deepEqual(["1", "14", "3", "35"].map((t) => days[meantBy(t, days)] ?? "none"), ["1", "14", "3", "none"]);
    assert.equal(meantBy("ma", ["January", "February", "March", "April", "May"]), 2);
});
