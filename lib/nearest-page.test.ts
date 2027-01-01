import assert from "node:assert/strict";
import { test } from "node:test";
import { nearestPages, slips } from "./nearest-page";

const first = (path: string) => nearestPages(path).places[0].href;

test("how many letters are wrong", () => {
    assert.deepEqual([slips("resume", "resume"), slips("resmue", "resume"), slips("", "abc"), slips("projcts", "projects")], [0, 2, 3, 1]);
});

test("a slip of the finger still finds the page", () => {
    assert.deepEqual(["/projcts", "/Resmue", "/arcde", "/lightsped", "/time-machin", "/statsu"].map(first), ["/#projects", "/resume", "/arcade", "/lightspeed", "/time-machine", "/status"]);
});

test("so does another word for it, or one cut short, or with an ending", () => {
    assert.deepEqual(["/cv", "/papers", "/blog", "/hire", "/eclipses", "/proj", "/resume.html", "/en/contact"].map(first), ["/resume", "/#publications", "/log", "/#contact", "/eclipse", "/#projects", "/resume", "/#contact"]);
});

test("with nothing near, the usual ones, and it says it isn't sure", () => {
    const lost = nearestPages("/zzqqxx-9471");
    assert.deepEqual([lost.sure, lost.places.map((p) => p.href)], [false, ["/#projects", "/resume", "/#contact"]]);
    assert.deepEqual(["/", "/nothing-like-it-and-the-one"].map((p) => nearestPages(p).sure), [false, false]);
    assert.equal(nearestPages("/projcts").sure, true);
});

test("never more than three", () => {
    assert.ok(nearestPages("/resume-arcade-status-privacy-terms").places.length <= 3);
});
