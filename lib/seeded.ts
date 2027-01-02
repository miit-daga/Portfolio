/** Chance that comes out the same each time for the same words: numbers from 0 to 1, one a call. */
export function seeded(text: string) {
    let a = 0;
    for (const ch of text) a = (a * 31 + ch.charCodeAt(0)) >>> 0;
    return mulberry32(a);
}

/** The generator itself (mulberry32), from a number. */
export function mulberry32(a: number) {
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Stars that don't move, the same each time: places in per cent of the screen, one
 *  in every `1 / big` two pixels across, none fainter than `faintest`. */
export function starField(seed: number, count: number, big: number, faintest: number) {
    const r = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    return Array.from({ length: count }, () => ({ x: r() * 100, y: r() * 100, s: r() < big ? 2 : 1, o: faintest + r() * 0.6 }));
}
