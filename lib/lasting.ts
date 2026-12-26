// What outlasts what (app/future): things people know, and about when each is gone; and
// a line someone has written, which goes a letter at a time.

/** The dates are the usual estimates. The footprints' was tens of millions of years, till a NASA study in 2016 saw how fast the Moon's dust is turned over. */
export const LASTS: { name: string; till: number }[] = [
    { name: "this site's name", till: 5.93 },
    { name: "everyone you know", till: 120 },
    { name: "a plastic bottle", till: 450 },
    { name: "the English you speak", till: 1000 },
    { name: "footprints on the Moon", till: 50_000 },
    { name: "Mount Rushmore", till: 7_000_000 },
    { name: "total eclipses", till: 600_000_000 },
    { name: "the sea", till: 1_100_000_000 },
    { name: "Voyager's golden record", till: 1_500_000_000 },
    { name: "a gold ring", till: 7_590_000_000 },
    { name: "starlight", till: 1e14 },
];
const HAIR = 1.0001; // (the slider's own rounding)
export const isGone = (till: number, years: number) => years * HAIR >= till;

// How much of a line is gone, by when: ink fades slowly, a flood takes a good deal at once,
// and stone keeps what's left for a very long time
const WEAR: [share: number, years: number][] = [[0, 60], [0.08, 900], [0.36, 12_000], [0.52, 40_000], [0.68, 100_000], [0.8, 1_300_000], [0.93, 250_000_000], [1, 1_000_000_000]];
/** When so much of it has gone. */
function wornBy(share: number) {
    const i = Math.max(1, WEAR.findIndex(([s]) => s >= share));
    const [[a, from], [b, to]] = [WEAR[i - 1], WEAR[i]];
    return 10 ** (Math.log10(from) + ((share - a) / (b - a)) * (Math.log10(to) - Math.log10(from)));
}

/** For each letter of a line, the year it goes; the same line always goes the same way. A gap between words has nothing to lose. */
export function letterEnds(line: string): number[] {
    let seed = 7;
    for (const c of line) seed = (seed * 31 + (c.codePointAt(0) ?? 0)) % 2147483647;
    const random = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
    const letters = [...line];
    const order = letters.flatMap((c, i) => (c.trim() ? [{ i, r: random() }] : [])).sort((a, b) => a.r - b.r);
    const ends = letters.map(() => Infinity);
    order.forEach(({ i }, k) => (ends[i] = wornBy((k + 1) / order.length)));
    return ends;
}

export type Written = "screen" | "ink" | "mud" | "clay" | "stone" | "gone";
/** What it's written in by then. */
export function writtenIn(years: number): Written {
    const at: [number, Written][] = [[1_000_000_000, "gone"], [1_300_000, "stone"], [100_000, "clay"], [12_000, "mud"], [60, "ink"]];
    return at.find(([from]) => years * HAIR >= from)?.[1] ?? "screen";
}
