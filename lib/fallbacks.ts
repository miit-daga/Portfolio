// The check Miit added to typescript-eslint (no-unnecessary-condition), as far as a page
// needs it (app/bugs): does what comes after ??, || or && ever change anything? It goes by
// what the left side can be whenever the right side is used, as the rule does.

export type Operator = "??" | "||" | "&&";
const NULLISH = ["undefined", "null"];
/** What there is of a type that would let the right side be used; null when there's no telling, or too much to list. */
function lets(part: string, operator: Operator): string[] | null {
    if (NULLISH.includes(part)) return operator === "&&" ? [] : [part];
    if (operator === "??") return [];
    if (part === "boolean") return [operator === "&&" ? "true" : "false"];
    if (operator === "&&") return null;
    if (part === "string") return ["''"];
    if (part === "bigint") return ["0n"];
    // (a number is falsy as 0, as -0 and as NaN)
    return null;
}

/** `type`: the left side's, as it's written: "string | undefined". */
export function isUseless(type: string, operator: Operator, right: string) {
    const all = type.split(" | ").map((part) => lets(part, operator));
    if (all.includes(null)) return false;
    const values = new Set(all.flat());
    return values.size === 1 && values.has(right);
}
export const sayUseless = (operator: Operator, right: string) => `Unnecessary \`${operator} ${right}\`, the left-hand side is already \`${right}\` whenever the right-hand side would be used.`;

export type Round = { name: string; type: string; operator: Operator; right: string; why: string };
/** One after another, the plain ones first and the tricky ones among them. */
export const ROUNDS: Round[] = [
    { name: "nickname", type: "string | undefined", operator: "??", right: "undefined", why: "It only steps in when nickname is undefined, and then it gives undefined." },
    { name: "count", type: "number", operator: "||", right: "0", why: "It looks like the last one, but count can be NaN, a sum gone wrong. Then this turns it into 0." },
    { name: "isAdmin", type: "boolean", operator: "||", right: "false", why: "The only thing a boolean can be that isn't true is false already." },
    { name: "middleName", type: "string | null", operator: "??", right: "undefined", why: "It turns null into undefined, and to a program those aren't the same." },
    { name: "title", type: "string", operator: "||", right: "''", why: "The only text that counts as nothing is the empty text, which is what it gives back." },
    { name: "note", type: "string | undefined", operator: "||", right: "''", why: "When there's no note at all, this makes it an empty one." },
    { name: "isPaid", type: "boolean", operator: "&&", right: "true", why: "It only looks at the right side when isPaid is true, and then it gives true." },
];
