import assert from "node:assert/strict";
import { test } from "node:test";
import { offMap } from "@/lib/neighbourhood";
import { doorstep, tileOf } from "./doorstep";

// a spot a quarter in and halfway down one tile of Kolkata's
const spot = offMap({ x: (12_213 + 0.25) / 2 ** 14, y: (7137 + 0.5) / 2 ** 14 });
const street = (text: string, y: number) => ({ text, lines: [[0, y, 2000, y, 4000, y]] });
const place = { text: "Esplanade", x: 1024, y: 3000, rank: 7 };

void test("the tile a spot is on", () => assert.equal(tileOf(spot), "14/12213/7137"));

void test("on a street, beside one, near somewhere, or nowhere with a name", () => {
    // (a unit of the tile is about half a metre there)
    assert.equal(doorstep(spot, { names: [place], streets: [street("Far Lane", 2500), street("Park Street", 2060)] }), "on Park Street");
    assert.equal(doorstep(spot, { names: [place], streets: [street("Far Lane", 2150)] }), "beside Far Lane");
    assert.equal(doorstep(spot, { names: [place], streets: [street("Far Lane", 2900)] }), "near Esplanade");
    assert.equal(doorstep(spot, { names: [], streets: [] }), null);
});
