// Curves drawn through given points, for the films and the zoom.

/** A smooth curve through [when, value] pairs that never overshoots them (Fritsch and Carlson's). */
export function smoothly(keys: readonly (readonly [number, number])[]) {
    const n = keys.length;
    const steps = keys.slice(1).map(([t, y], i) => (y - keys[i][1]) / (t - keys[i][0]));
    const slopes = keys.map((_, i) => {
        if (i === 0) return steps[0];
        if (i === n - 1) return steps[n - 2];
        const [a, b] = [steps[i - 1], steps[i]];
        return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    });
    return (t: number) => {
        let i = 0;
        while (i < n - 2 && t > keys[i + 1][0]) i++;
        const [[t0, y0], [t1, y1]] = [keys[i], keys[i + 1]];
        return hermite([y0, slopes[i]], [y1, slopes[i + 1]], t1 - t0)(Math.min(t1, Math.max(t0, t)) - t0);
    };
}
/** From one [value, speed] to another in so long. */
export function hermite([y0, v0]: [number, number], [y1, v1]: [number, number], long: number) {
    return (t: number) => {
        const f = Math.min(1, Math.max(0, t / long));
        const [f2, f3] = [f * f, f * f * f];
        return y0 * (2 * f3 - 3 * f2 + 1) + v0 * long * (f3 - 2 * f2 + f) + y1 * (3 * f2 - 2 * f3) + v1 * long * (f3 - f2);
    };
}
