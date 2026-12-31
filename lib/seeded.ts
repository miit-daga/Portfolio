/** Chance that comes out the same each time for the same words: numbers from 0 to 1, one a call. */
export function seeded(text: string) {
    let a = 0;
    for (const ch of text) a = (a * 31 + ch.charCodeAt(0)) >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
