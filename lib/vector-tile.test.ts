import assert from "node:assert/strict";
import { test } from "node:test";
import { readTile } from "./vector-tile";

// a tile written out by hand, a field at a time
const field = (n: number, body: number[]) => [n * 8 + 2, body.length, ...body];
const word = (s: string) => [...new TextEncoder().encode(s)];
const pen = (what: number, times: number) => what + times * 8;
const by = (n: number) => (n < 0 ? -n * 2 - 1 : n * 2);

const road = [...field(2, [0, 0, 1, 1]), 3 * 8, 2, ...field(4, [pen(1, 1), by(10), by(20), pen(2, 2), by(5), by(0), by(0), by(-7)])];
const lake = [3 * 8, 3, ...field(4, [pen(1, 1), by(1), by(1), pen(2, 2), by(4), by(0), by(0), by(4), pen(7, 1)])];
const layer = [15 * 8, 2, ...field(1, word("ways")), ...field(2, road), ...field(2, lake), ...field(3, word("class")), ...field(3, word("lanes")), ...field(4, field(1, word("primary"))), ...field(4, [5 * 8, 3]), 5 * 8, 0x80, 0x20];
const tile = new Uint8Array(field(3, layer));

test("a tile's layers, and the shapes on them with what's said of each", () => {
    const { ways } = readTile(tile);
    assert.equal(ways.extent, 4096);
    assert.deepEqual(ways.features[0], { type: 2, props: { class: "primary", lanes: 3 }, lines: [[10, 20, 15, 20, 15, 13]] });
});

test("an area is closed, back to where it began", () => {
    assert.deepEqual(readTile(tile).ways.features[1], { type: 3, props: {}, lines: [[1, 1, 5, 1, 5, 5, 1, 1]] });
});

test("an empty one has nothing on it", () => {
    assert.deepEqual(readTile(new Uint8Array()), {});
});
