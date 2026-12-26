import assert from "node:assert/strict";
import { test } from "node:test";
import { paletteFilter } from "./page-search";

const paper = ["DisagreementNet Journal of Things", "knee osteoarthritis (grading) semi-supervised"];

test("every word typed must begin a word of the item", () => {
    assert.equal(paletteFilter("Publications:DisagreementNet", "arthritis", paper), 0);
    assert.equal(paletteFilter("Publications:DisagreementNet", "disagreement moon", paper), 0);
    assert.ok(paletteFilter("Publications:DisagreementNet", "osteo knee", paper) > 0);
});

test("words in brackets and after a hyphen count as begun", () => {
    assert.deepEqual(["grading", "supervised"].map((w) => paletteFilter("x", w, paper)), [0.4, 0.4]);
});

test("found by its name, it ranks above one found only in its text; nothing typed shows all", () => {
    assert.equal(paletteFilter("Arcade", "arc"), 1);
    assert.equal(paletteFilter("Arcade", "things", paper), 1);
    assert.equal(paletteFilter("Arcade", "KNEE", paper), 0.4);
    assert.equal(paletteFilter("Arcade", "  "), 1);
});
