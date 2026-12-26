// Voyager 1, which goes straight on, 3.565 AU a year, one way. Its place on 26 December
// 2026 is NASA's (JPL Horizons), from the Sun, and good to a small part of an AU for
// years either side.
const DAY_MS = 86_400_000;
const RAD = Math.PI / 180;
const SEEN = { on: Date.UTC(2026, 11, 26), au: 172.76 };
export const VOYAGER = { perYear: 3.565, lon: 256.79 * RAD, lat: 35.16 * RAD };
export const voyagerAu = (t: Date) => SEEN.au + ((t.getTime() - SEEN.on) / (365.25 * DAY_MS)) * VOYAGER.perYear;
