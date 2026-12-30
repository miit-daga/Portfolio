import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { UPSTREAM } from "../../constants/upstream";
import { BADGES, RANKS } from "./logbook";

// The terminal is a page of its own (public/terminal.html) and can't import
// these, so it carries copies: this says when one of them has fallen behind.

const terminal = readFileSync("public/terminal.html", "utf8");
const literal = (name: string): string => new RegExp(`const ${name} = ([\\s\\S]*?);\\n`).exec(terminal)?.[1] ?? "";

test("the terminal's logbook has the arcade's badges", () => {
    const badges = JSON.parse(literal("LOG_BADGES").replace(/,\s*}$/, "}"));
    assert.deepEqual(badges, Object.fromEntries(BADGES.map((b) => [b.id, [b.game, b.name, b.how]])));
});
test("the terminal's logbook has the arcade's ranks", () => {
    assert.deepEqual(JSON.parse(literal("LOG_RANKS")), RANKS.map((r) => [r.at, r.name]));
});
test("git show has every fix the site lists, in the same order", () => {
    const diffs: { pr: number }[] = JSON.parse(readFileSync("public/upstream-diffs.json", "utf8"));
    assert.deepEqual(diffs.map((d) => d.pr), UPSTREAM.map((m) => m.pr));
});
test("the lines the site shows of each fix are the ones that were merged", () => {
    const diffs: { pr: number; files: { path: string; diff: string }[] }[] = JSON.parse(readFileSync("public/upstream-diffs.json", "utf8"));
    for (const { pr, file, change } of UPSTREAM) {
        const lines = diffs.find((d) => d.pr === pr)?.files.find((f) => f.path === file)?.diff.split("\n") ?? [];
        for (const line of change) assert.ok(lines.includes(line), `#${pr} ${line}`);
    }
});
