// (on its own, without three.js, for ./moon-flight.tsx to start with)

// the day of the flight (launch is day 0), at each of these points along it
const DAYS: [number, number][] = [[0.09, 0], [0.15, 1], [0.2, 3], [0.25, 4], [0.3, 6], [0.355, 11], [0.42, 17.4], [0.6, 22.2], [0.68, 23], [0.73, 26], [0.77, 31], [0.81, 33], [0.835, 34], [0.885, 40]];
/** Which day it is, with its fraction. */
export function dayAt(p: number) {
    const i = DAYS.findIndex(([t]) => p < t);
    if (i === 0) return 0;
    if (i < 0) return 40;
    const [[a, x], [b, y]] = [DAYS[i - 1], DAYS[i]];
    return x + ((p - a) / (b - a)) * (y - x);
}
