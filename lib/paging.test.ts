import assert from "node:assert/strict";
import { test } from "node:test";
import { lastPage, pageAt } from "./paging";

// (the list of the project's own test)
const VALUES = [1, 1, 1, 1, 1, 1, 2, 3, 4, 4, 4, 4, 5, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 8, 9, 9, 9, 9, 9, 9];
function backFromTheEnd(values: number[], size: number, fixed: boolean) {
    let page = lastPage(values, size, fixed);
    const seen = new Set(page.items);
    while (page.previous) {
        page = pageAt(values, size, page.previous, fixed);
        page.items.forEach((i) => seen.add(i));
    }
    return seen.size;
}
test("Django REST framework: going back from a last page that isn't full passed items over; now it doesn't", () => {
    assert.deepEqual(lastPage(VALUES, 7, false).items, [28, 29]);
    assert.equal(backFromTheEnd(VALUES, 7, false), 25);
    assert.equal(backFromTheEnd(VALUES, 7, true), 30);
});
test("Django REST framework: a full last page, or items that all differ, were never in trouble", () => {
    for (const fixed of [false, true]) {
        assert.equal(backFromTheEnd(VALUES, 5, fixed), 30);
        assert.equal(backFromTheEnd(VALUES.map((_, i) => i), 7, fixed), 30);
    }
});
