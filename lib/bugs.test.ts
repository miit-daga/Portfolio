import assert from "node:assert/strict";
import { test } from "node:test";
import { SIDE, askAbout, dumps, greyErosion, logsOf, makeLogger, maxOf, minOf, runErosion } from "./bugs";

const logged = (fixed: boolean) => {
    const out: string[] = [];
    return { out, logger: makeLogger(() => fixed, (t) => out.push(t)) };
};
test("NestJS: once switched off, asking for errors did nothing; now it does", () => {
    for (const fixed of [false, true]) {
        const { out, logger } = logged(fixed);
        logger.error("shown");
        logger.override(false);
        logger.error("hidden");
        logger.override(["error"]);
        logger.error("asked for");
        assert.deepEqual(out, fixed ? ["shown", "asked for"] : ["shown"]);
        logger.override(false);
        logger.error("hidden again");
        assert.equal(out.includes("hidden again"), false);
    }
});

test("NestJS: asking for the console did nothing once levels were chosen too; now it does", () => {
    const said: Parameters<typeof logsOf>[0] = [["log", "a"], ["error", "b"]];
    const went = (levels: ("log" | "error")[] | undefined, forceConsole: boolean, fixed: boolean) => logsOf(said, { levels, forceConsole }, fixed).map((l) => `${l.text} ${l.to}`);
    assert.deepEqual(went(["error"], true, false), ["b screen"]);
    assert.deepEqual(went(["error"], true, true), ["b console"]);
    assert.deepEqual(went(["log"], true, false), ["a screen", "b screen"]); // (whatever is graver comes too)
    for (const fixed of [false, true]) {
        assert.deepEqual(went(undefined, true, fixed), ["a console", "b console"]);
        assert.deepEqual(went(["error"], false, fixed), ["b screen"]);
        assert.deepEqual(went(undefined, false, fixed), ["a screen", "b screen"]);
    }
});

test("mingo: one missing value lost the highest, never the lowest; now neither", () => {
    assert.equal(maxOf([3, undefined], false), null);
    assert.equal(maxOf([3, undefined], true), 3);
    assert.equal(minOf([3, undefined, 2]), 2);
    for (const fixed of [false, true]) {
        assert.equal(maxOf([12, 5, 30], fixed), 30);
        assert.equal(maxOf([undefined, undefined], fixed), null);
    }
    assert.equal(minOf([undefined]), null);
});

const none = new Array<boolean>(SIDE * SIDE).fill(false);
const only = (...on: number[]) => none.map((_, i) => on.includes(i));
const MIDDLE = 12;
const picture = { w: 3, h: 2, px: new Uint8ClampedArray([9, 5, 7, 4, 8, 6]) };
test("SciPy: a filter takes the darkest of the neighbours that count", () => {
    assert.deepEqual([...greyErosion(picture, only(MIDDLE)).px], [9, 5, 7, 4, 8, 6]);
    // itself and the one to its right; past the edge it's mirrored
    assert.deepEqual([...greyErosion(picture, only(MIDDLE, MIDDLE + 1)).px], [5, 5, 7, 4, 6, 6]);
});
test("SciPy: with an empty footprint it crashed, or on a Mac said nothing; now it says why", () => {
    assert.deepEqual(runErosion(picture, none, { fixed: false, mac: false }), { kind: "crash" });
    assert.deepEqual(runErosion(picture, none, { fixed: false, mac: true }), { kind: "nothing" });
    assert.deepEqual(runErosion(picture, none, { fixed: true, mac: false }), { kind: "error", text: "ValueError: All-zero footprint is not supported." });
});

test("haystack: words come out as they went in", () => {
    assert.equal(askAbout("cities", ["東京", "दिल्ली"], true), 'Modify \'cities\' (current: ["東京", "दिल्ली"]): ');
    assert.equal(dumps(["東京"], true), '["\\u6771\\u4eac"]');
    assert.equal(dumps(["Zoë", 'say "hi"'], true), '["Zo\\u00eb", "say \\"hi\\""]');
});
