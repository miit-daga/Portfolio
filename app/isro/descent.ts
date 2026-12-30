// Vikram's last seven minutes, as flown: heights, distances, speeds and times from
// ISRO's own papers on it (the powered descent of Chandrayaan-3: 6.8 km up over the
// Moon's mean surface and 28.52 km short, at 336 m/s along and 59 down; 175 s of
// fine braking to 800 m over the site; 12 s still; 131 s down to 150 m; 22 s still,
// looking; 73 s to 10 m, and the rest at a steady metre or so a second).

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
function hermite([y0, v0]: [number, number], [y1, v1]: [number, number], long: number) {
    return (t: number) => {
        const f = Math.min(1, Math.max(0, t / long));
        const [f2, f3] = [f * f, f * f * f];
        return y0 * (2 * f3 - 3 * f2 + 1) + v0 * long * (f3 - 2 * f2 + f) + y1 * (3 * f2 - 2 * f3) + v1 * long * (f3 - f2);
    };
}

export const BRAKED = 175; // seconds, from the start of fine braking
export const LOOKING = 318;
export const DROPS = 340;
export const TEN_UP = 413;
export const DOWN = 422;
const SITE_UP = 532; // the site, over the Moon's mean surface

const braking = hermite([6800 - SITE_UP, -59], [800, 0], BRAKED);
const along = hermite([28_520, -336], [0, 0], BRAKED);
const sinking = hermite([800, 0], [150, 0], LOOKING - BRAKED - 12);
const dropping = hermite([150, 0], [10, -10 / 9], TEN_UP - DROPS);

/** Its height over the landing point, in metres, `t` seconds in. */
export function heightAt(t: number) {
    if (t < BRAKED) return braking(t);
    if (t < LOOKING) return sinking(t - BRAKED - 12);
    if (t < TEN_UP) return dropping(t - DROPS);
    return Math.max(0, (10 * (DOWN - t)) / (DOWN - TEN_UP));
}
/** How far it still has to go along the ground, in metres. */
export const togoAt = (t: number) => along(t);
/** How far it leans back from upright, in degrees: its engines slow it as well as hold it up. */
export const leanAt = smoothly([[0, 50], [70, 47], [135, 24], [BRAKED, 0], [BRAKED + 1, 0]]);

/** The seconds, for how far the scroll is through the landing (0 to 1): slower and slower toward the ground. */
export const secondsAt = smoothly([[0, 0], [0.05, 5], [0.28, BRAKED - 6], [0.37, BRAKED + 14], [0.5, LOOKING], [0.58, DROPS + 4], [0.72, TEN_UP - 3], [0.88, DOWN], [1, DOWN + 12]]);
