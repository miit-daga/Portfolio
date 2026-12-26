// A date as a place on the Earth's way round the Sun (components/ui/year-ring.tsx): each lap
// is a year, and going back past New Year is going back a year. Times are in years, with
// the part of the year gone by after the point; dates are UTC.

const DAY_MS = 86_400_000;
/** Where the Earth is as a year begins, seen from the north: degrees round, the way the planets go. */
const NEW_YEAR = 100;

const startOf = (year: number) => new Date(0).setUTCFullYear(year, 0, 1); // (Date.UTC would take years 0 to 99 as 1900s)

export function yearsOf(ms: number) {
    const y = new Date(ms).getUTCFullYear();
    return y + (ms - startOf(y)) / (startOf(y + 1) - startOf(y));
}
export function msOf(years: number) {
    const y = Math.floor(years);
    return startOf(y) + (years - y) * (startOf(y + 1) - startOf(y));
}

const lap = (deg: number) => ((deg % 360) + 360) % 360;
export const angleOf = (years: number) => lap(NEW_YEAR + (years - Math.floor(years)) * 360);
/** The time nearest to `years` at which the Earth is at that angle: dragged on past New Year, it's the next one. */
export function draggedTo(years: number, angle: number) {
    const by = lap(angle - angleOf(years) + 180) - 180;
    return years + by / 360;
}
/** The same day in another year; the 28th, for a 29 February that isn't there. */
export function sameDayIn(ms: number, year: number) {
    const d = new Date(ms);
    const [m, day] = [d.getUTCMonth(), d.getUTCDate()];
    const most = new Date(new Date(0).setUTCFullYear(year, m + 1, 0)).getUTCDate();
    return new Date(0).setUTCFullYear(year, m, Math.min(day, most)) + DAY_MS / 2;
}
