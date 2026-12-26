import assert from "node:assert/strict";
import { test } from "node:test";
import { hasLink, isCrude, plainText } from "./words";

test("what's shown is one line of plain text, no longer than it may be", () => {
    assert.equal(plainText("  hello\n\tthere <b>you</b> ", 40), "hello there you");
    assert.equal(plainText("abcdef", 3), "abc");
    assert.equal(plainText("a\u202eb\u200bc\u0000d", 10), "abc d");
    assert.deepEqual([null, 3, {}].map((v) => plainText(v, 10)), ["", "", ""]);
});

test("the joiners that Hindi and emoji are written with stay", () => {
    assert.equal(plainText("\u0915\u094d\u200d\u0937", 10), "\u0915\u094d\u200d\u0937");
});

test("crude words are caught where a word begins, not inside one", () => {
    assert.deepEqual(["Shitty day", "Scunthorpe", "a grape"].map(isCrude), [true, false, false]);
});

test("a web address is one however it's written", () => {
    assert.deepEqual(["see https://a.test", "www.thing", "buy at cheap-stuff.shop now", "hello. Me again", "3.5 of them"].map(hasLink), [true, true, true, false, false]);
});
