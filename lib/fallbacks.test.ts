import assert from "node:assert/strict";
import { test } from "node:test";
import { ROUNDS, isUseless, sayUseless, type Operator } from "./fallbacks";

// What the rule itself says (typescript-eslint 8.77.1-alpha.31), run over every one of these
const TYPES = ["string | undefined", "string | null", "string | null | undefined", "boolean", "boolean | undefined", "string", "number", "bigint", "number | undefined"];
const OPERATORS: Operator[] = ["??", "||", "&&"];
const RIGHTS = ["undefined", "null", "false", "true", "0", "''", "'hi'"];
const FLAGGED = new Set(["string | undefined ?? undefined", "string | null ?? null", "boolean || false", "boolean && true", "boolean | undefined ?? undefined", "boolean | undefined && true", "string || ''", "number | undefined ?? undefined"]);

test("it agrees with the linter on all 189", () => {
    let many = 0;
    for (const t of TYPES) for (const o of OPERATORS) for (const r of RIGHTS) {
        assert.equal(isUseless(t, o, r), FLAGGED.has(`${t} ${o} ${r}`), `${t} ${o} ${r}`);
        many++;
    }
    assert.equal(many, 189);
});
test("and says it as the linter does", () => {
    assert.equal(sayUseless("??", "undefined"), "Unnecessary `?? undefined`, the left-hand side is already `undefined` whenever the right-hand side would be used.");
});
test("the rounds have some of each, and no two the same", () => {
    const useless = ROUNDS.filter((r) => isUseless(r.type, r.operator, r.right)).length;
    assert.equal(useless, 4);
    assert.equal(ROUNDS.length, 7);
    assert.equal(new Set(ROUNDS.map((r) => `${r.type}${r.operator}${r.right}`)).size, 7);
});
