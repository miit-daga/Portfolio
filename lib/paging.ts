// Paging through a list by cursors as Django REST framework does it (rest_framework/
// pagination.py, CursorPagination), with Miit's fix or without: small enough for a page
// (app/bugs). A cursor is a place in the list, "after this value", and since several items
// can share a value, how many to pass over from there; or, without a value, from the list's end.

export type Cursor = { offset: number; reverse: boolean; position: number | null };
export type Page = { /** which items, by their place in the list */ items: number[]; previous: Cursor | null; next: Cursor | null };

type Way = { items: number[]; value: (i: number) => number; compare: number | null };
/** Along the page to the first item whose value isn't its neighbour's: it can be the mark, with this many to pass over. */
function mark({ items, value, compare }: Way) {
    let last = compare;
    for (const [offset, i] of items.entries()) {
        if (value(i) !== last) return { offset, position: value(i) };
        last = value(i);
    }
    return null;
}

type Side = Omit<Way, "compare"> & { cursor: Cursor | null; size: number; fixed: boolean; /** whether the link goes backwards */ back: boolean; /** nothing beyond on the other side: the first page, or the last */ atEnd: boolean; beyond: number | null; edge: number | null };
function link(side: Side): Cursor {
    const { items, value, cursor, size, fixed, back, atEnd, beyond, edge } = side;
    if (!items.length) return { offset: 0, reverse: back, position: edge };
    const turning = cursor !== null && cursor.reverse !== back && cursor.offset !== 0;
    const found = mark({ items, value, compare: turning ? value(items[0]) : edge });
    if (found) return { ...found, reverse: back };
    // All on the page share one value. At the list's end, it's counted from there, and this is
    // the fix: by as many as the page has, not as many as it could have
    if (atEnd) return { offset: fixed ? items.length : size, reverse: back, position: null };
    if (cursor?.reverse === back) return { offset: cursor.offset + size, reverse: back, position: beyond };
    return { offset: 0, reverse: back, position: beyond };
}

/** The page at a cursor, or the first, of a list whose items have these values, in order. */
export function pageAt(values: number[], size: number, cursor: Cursor | null, fixed: boolean): Page {
    const value = (i: number) => values[i];
    const { offset, reverse, position } = cursor ?? { offset: 0, reverse: false, position: null };
    const all = values.map((_, i) => i);
    if (reverse) all.reverse();
    const from = all.filter((i) => position === null || (reverse ? value(i) < position : value(i) > position)).slice(offset, offset + size + 1);
    const items = from.slice(0, size);
    const following = from.length > size ? value(from[size]) : null;
    const came = position !== null || offset > 0;
    if (reverse) items.reverse();
    const [hasNext, hasPrevious] = reverse ? [came, following !== null] : [following !== null, came];
    const [nextEdge, previousEdge] = reverse ? [position, following] : [following, position];
    const both = { value, cursor, size, fixed };
    return {
        items,
        next: hasNext ? link({ ...both, items: [...items].reverse(), back: false, atEnd: !hasPrevious, beyond: previousEdge, edge: nextEdge }) : null,
        previous: hasPrevious ? link({ ...both, items, back: true, atEnd: !hasNext, beyond: nextEdge, edge: previousEdge }) : null,
    };
}

/** The last page, by following the links from the first. */
export function lastPage(values: number[], size: number, fixed: boolean): Page {
    let page = pageAt(values, size, null, fixed);
    for (let n = 0; page.next && n <= values.length; n++) page = pageAt(values, size, page.next, fixed);
    return page;
}
