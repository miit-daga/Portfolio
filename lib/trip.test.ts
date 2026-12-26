import assert from "node:assert/strict";
import { test } from "node:test";
import { REGIONS, best, legOf, lightThereAndBack, onGlobe, packetsIn, placesIn, standBack, wayBetween } from "./trip";

const kolkata = { name: "Kolkata", lat: 22.57, lon: 88.36 };

test("light in a cable takes about a hundredth of a second to go 1,000 km and back", () => {
    assert.ok(Math.abs(lightThereAndBack(1000) - 9.79) < 0.01);
});

test("Kolkata to Mumbai, and to Washington", () => {
    const near = legOf(kolkata, REGIONS.bom1, 37);
    assert.ok(Math.abs(near.km - 1660) < 20, `${near.km}`);
    assert.ok(near.light > 15 && near.light < 18);
    assert.ok(Math.abs(legOf(kolkata, REGIONS.iad1, 260).km - 12_950) < 150);
});

test("the host's label says which way a reply came, and where it was made", () => {
    assert.deepEqual([placesIn("bom1::iad1::627pr-1798").near?.name, placesIn("bom1::iad1::627pr-1798").far?.name], ["Mumbai", "Washington"]);
    assert.deepEqual(placesIn("bom1::6b9ct-1798"), { near: REGIONS.bom1, far: null });
    assert.deepEqual([placesIn(null), placesIn("xyz9::constructor::1")], [{ near: null, far: null }, { near: null, far: null }]);
});

test("the way over the ground starts at one and ends at the other, and rises between", () => {
    const way = wayBetween(kolkata, REGIONS.iad1, 20);
    const height = way.map((p) => Math.hypot(...p));
    assert.equal(way.length, 21);
    assert.ok(Math.hypot(...onGlobe(kolkata).map((v, i) => v - way[0][i])) < 0.01);
    assert.ok(Math.hypot(...onGlobe(REGIONS.iad1).map((v, i) => v - way[20][i])) < 0.01);
    assert.ok(height[10] > 1.2 && height[0] < 1.01);
    assert.ok(wayBetween(kolkata, kolkata, 4).flat().every(Number.isFinite));
});

test("standing farther back for places farther apart", () => {
    assert.ok(standBack(kolkata, REGIONS.iad1).far > standBack(kolkata, REGIONS.bom1).far);
    assert.ok(Math.abs(Math.hypot(...standBack(kolkata, REGIONS.bom1).at) - 1) < 1e-9);
});

test("the best go, and the packets a page takes", () => {
    assert.deepEqual([best([44, 37, 120]), best([])], [37, null]);
    assert.deepEqual([packetsIn(79_646), packetsIn(0)], [57, 1]);
});
