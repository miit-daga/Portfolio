import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SPEEDS, joined, pickWords, readList, sayLasts, takeApart } from "./password";

const { ranks, good } = readList(readFileSync("public/password/common.txt", "utf8"));
const split = (p: string) => takeApart(p, ranks).parts.map((x) => x.text);
const guesses = (p: string) => takeApart(p, ranks).guesses;

test("the commonest is the first guess", () => {
    assert.ok(guesses("password") <= 2);
    assert.equal(sayLasts(guesses("password") / SPEEDS.badly), "no time at all");
});
test("a password is taken apart the way people put it together", () => {
    assert.deepEqual(split("Kolkata1998!"), ["Kolkata", "1998", "!"]);
    assert.deepEqual(split("qwerty"), ["qwerty"]);
    assert.deepEqual(split("p@ssw0rd"), ["p@ssw0rd"]);
    assert.deepEqual(split("aaaaaaaa"), ["aaaaaaaa"]);
    assert.deepEqual(split("rahul12345"), ["rahul", "12345"]);
    assert.match(takeApart("14/02/1999", ranks).parts[0].says, /date/);
    assert.match(takeApart("p@ssw0rd", ranks).parts[0].says, /look-alikes/);
    assert.match(takeApart("drowssap", ranks).parts[0].says, /backwards/);
});
test("the little changes people make add little; length by chance adds a lot", () => {
    assert.ok(guesses("Password1!") < 1e6);
    assert.ok(guesses("Kolkata1998!") < 1e9);
    assert.ok(guesses("x7#Kq9!vTz2p") > 1e18);
    assert.ok(guesses("lampriverorbitcactusviolin") > 1e14);
    assert.ok(guesses("lamp river orbit cactus violin") < 1e21);
});
test("never more guesses than trying everything, and nothing for nothing", () => {
    for (const p of ["a", "zq", "7f$", "hello world", "日本語のパス", "x".repeat(200)]) {
        const g = guesses(p);
        assert.ok(g > 0 && Number.isFinite(g), p);
    }
    assert.equal(guesses(""), 0);
});
test("for showing, what has no pattern in it is one piece", () => {
    assert.deepEqual(joined(takeApart("rahulx7#Kq", ranks).parts).map((x) => x.text), ["rahul", "x7#Kq"]);
});
test("times in words", () => {
    assert.equal(sayLasts(3600), "an hour");
    assert.equal(sayLasts(86_400 * 3), "3 days");
    assert.equal(sayLasts(31_557_600 * 5400), "5,400 years");
    assert.equal(sayLasts(31_557_600 * 2.31e6), "2.3 million years");
    assert.equal(sayLasts(1e30), "longer than there's been a universe");
});
test("words by chance come from the whole list, and aren't made out stronger than they are", () => {
    let i = 0;
    const words = pickWords(good, 6, (n) => (i += 1297) % n);
    assert.equal(good.length, 7776);
    assert.equal(new Set(words).size, 6);
    // someone who knows it's six of these words, with spaces, has 7,776 to the sixth to try
    const all = 7776 ** 6;
    const g = guesses(words.join(" "));
    assert.ok(g > all / 1000 && g < all * 1000, g.toExponential(1));
    assert.ok(guesses(words.join("-")) >= g);
});
