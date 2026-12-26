import { AU_KM } from "@/lib/light-mail";

// What there is to say of the moment somebody was born (app/birthday), apart from its sky.
// Nothing here leaves the visitor's browser.

const DAY_MS = 86_400_000;
const YEAR_DAYS = 365.25636; // once round the Sun, by the stars
const MARS_DAYS = 686.98;

/** A clock's reading somewhere, as a moment. (A place's clocks have changed over the years: the browser knows how.) */
export function momentOf(date: string, time: string, zone: string): Date {
    const wanted = Date.parse(`${date}T${time}:00Z`);
    const clock = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    const reads = (t: number) => {
        const p = Object.fromEntries(clock.formatToParts(t).map((x) => [x.type, Number(x.value)]));
        return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    };
    // (the second look is for a change of the clocks in between)
    const first = wanted - (reads(wanted) - wanted);
    return new Date(first - (reads(first) - wanted));
}

export const yearsSince = (born: Date, now: Date) => (now.getTime() - born.getTime()) / DAY_MS / YEAR_DAYS;
/** How far the Earth has carried them round the Sun since, in km. */
export const carried = (born: Date, now: Date) => yearsSince(born, now) * 2 * Math.PI * AU_KM * 0.99993;

/** Their age on Mars, and when they turn the next. */
export function onMars(born: Date, now: Date) {
    const age = Math.floor((now.getTime() - born.getTime()) / DAY_MS / MARS_DAYS);
    return { age, next: new Date(born.getTime() + (age + 1) * MARS_DAYS * DAY_MS) };
}

const PHASES = ["a new Moon", "a thin crescent, growing", "a half Moon, growing", "a nearly full Moon, growing", "a full Moon", "a nearly full Moon, shrinking", "a half Moon, shrinking", "a thin crescent, shrinking"];
/** The Moon's face, from how far round from the Sun it was (degrees). */
export const moonSaid = (fromSun: number) => PHASES[Math.round((((fromSun % 360) + 360) % 360) / 45) % 8];

/** A star near enough that the light it's seen by now set out about then: its name, figure, place, brightness and distance in light-years. */
export type BirthStar = [name: string, figure: string, ra: number, dec: number, mag: number, years: number];
/** Theirs: the one whose light has been on its way for nearest to as long as they have; null for the very young. */
export function starFor(age: number, stars: Record<string, BirthStar>): BirthStar | null {
    if (age < 4) return null;
    const all = Object.values(stars).map((s) => ({ s, off: Math.abs(s[5] - age) }));
    const least = Math.min(...all.map((a) => a.off));
    // (of those as near as makes no difference, the brightest)
    return all.filter((a) => a.off <= least + 0.35).sort((a, b) => a.s[4] - b.s[4])[0]?.s ?? null;
}

// ---- the dials it's set with (app/birthday/when.tsx) -----------------------------------

export const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
/** Which of a dial's readings somebody means by what they've typed so far; -1 when it's none of them. */
export function meantBy(typed: string, readings: string[]) {
    const all = readings.map((r) => r.toLowerCase());
    const exact = all.indexOf(typed.toLowerCase());
    return exact >= 0 ? exact : all.findIndex((r) => r.startsWith(typed.toLowerCase()));
}
