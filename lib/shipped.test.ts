import assert from "node:assert/strict";
import { test } from "node:test";
import { newestShipped, since } from "./shipped";

const c = (message: string, at = "2026-12-31T10:00:00Z") => ({ message, at, url: `https://example.com/${message.length}` });

test("the newest change a visitor would notice, in its first line", () => {
    const got = newestShipped([c("docs: the readme"), c("chore(deps): newer tools"), c("fix(dish): the dish turns again\n\n- and more"), c("feat: older")]);
    assert.equal(got?.what, "The dish turns again");
});

test("nothing worth telling is nothing", () => {
    assert.equal(newestShipped([c("docs: a"), c("Merge branch 'x'"), c("feature: not one of ours")]), null);
    assert.equal(newestShipped([c("feat: no date", "")]), null);
});

test("how long ago, in the largest whole unit", () => {
    const now = Date.parse("2026-12-31T12:00:00Z");
    assert.equal(since("2026-12-31T11:59:40Z", now), "just now");
    assert.equal(since("2026-12-31T11:59:00Z", now), "1 minute ago");
    assert.equal(since("2026-12-31T09:00:01Z", now), "2 hours ago");
    assert.equal(since("2026-12-30T12:00:00Z", now), "1 day ago");
    // a clock a little ahead of GitHub's
    assert.equal(since("2026-12-31T12:03:00Z", now), "just now");
});
