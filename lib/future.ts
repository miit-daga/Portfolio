// The site in the far future (app/future): what's known to be coming, from tomorrow to
// the last star, and what will have become of this site. The dates are the usual best
// estimates; the farther ones are good to a factor of a few.

/** `left`: what's left of the site by then, a picture of its own for each (app/future/scene.tsx). */
export type Moment = { years: number; what: string; site: string; left: Left };
export type Left = "online" | "arrived" | "expired" | "screenshot" | "print" | "torn" | "mud" | "under" | "clay" | "fossil" | "cliff" | "split" | "worn" | "sand" | "lava" | "gas" | "cloud" | "grain" | "dark";
export const MOMENTS: Moment[] = [
    { years: 0, what: "The Sun is 4.6 billion years old, about halfway through its life. The Earth is the only place known to have anyone on it.", site: "Online. You're reading it.", left: "online" },
    { years: 4.25, what: "Light that leaves the Earth today reaches Proxima Centauri, the nearest star after the Sun.", site: "Any message sent there today from the slowest inbox has just arrived.", left: "arrived" },
    { years: 5.93, what: "It's 30 November 2032. In space, nothing much happens that day.", site: "The name miitdaga.in runs out, unless somebody pays for it again.", left: "expired" },
    { years: 34.585, what: "Halley's comet is back, in July 2061, for the first time since 1986.", site: "No browser opens it any more. Somebody has a screenshot.", left: "screenshot" },
    { years: 120, what: "Everyone alive today is gone, or very nearly.", site: "So is everyone who ever visited. The servers went long ago. One printed copy is left, fading in a drawer.", left: "print" },
    { years: 1000, what: "English has changed so much that today's reads the way Old English does to us.", site: "The print is brown and torn. \"Software\", it says, and nobody knows what that was.", left: "torn" },
    { years: 12_000, what: "The Earth's slow wobble has made Vega the pole star, as it was when people painted in caves.", site: "The drawer is gone, and the house, and the town. The page went under in a flood, and the mud is closing over it.", left: "mud" },
    { years: 40_000, what: "Voyager 1 drifts within two light-years of another star, Gliese 445, still carrying its golden record.", site: "This site was never on that record. The mud has closed over all but a few scraps of the page.", left: "under" },
    { years: 100_000, what: "The stars have moved. The Big Dipper no longer looks like one.", site: "The mud has dried to clay, and the page is a shadow pressed into it.", left: "clay" },
    { years: 1_300_000, what: "Another star, Gliese 710, passes through the edge of the solar system, and is the brightest in the sky for a while.", site: "The clay has turned to stone, and the page with it. It's a fossil now.", left: "fossil" },
    { years: 50_000_000, what: "Mars has lost its larger moon, Phobos, which has come down in pieces or become a ring.", site: "The fossil is under half a mile of rock. All of history is a dark line in the cliff, as thick as a page.", left: "cliff" },
    { years: 250_000_000, what: "The continents have come together again in one, most of it desert.", site: "Mountains have pushed the fossil back up to the surface, and broken it in two. Nobody is there to pick it up.", left: "split" },
    { years: 600_000_000, what: "The Moon has drifted too far away to cover the Sun. There has been a last total eclipse, and there won't be another.", site: "Wind and sand are taking off the last of the letters.", left: "worn" },
    { years: 1_100_000_000, what: "The Sun is a tenth brighter, and the seas have boiled away. If anything lives, it's small, and underground.", site: "The golden record on Voyager could still be played. This site is sand.", left: "sand" },
    { years: 5_000_000_000, what: "The Sun runs out of hydrogen in its middle, and starts to swell.", site: "The sand has been rock, and lava, and sand again, many times over.", left: "lava" },
    { years: 7_590_000_000, what: "The Sun, a red giant 250 times as wide as it is today, takes in Mercury, Venus, and almost certainly the Earth.", site: "Every atom that was ever part of a server is part of the Sun.", left: "gas" },
    { years: 8_000_000_000, what: "It has blown its outer layers away. What's left is a white dwarf, the size the Earth was, cooling.", site: "Some of what was this site is in the cloud going outward. It may end up in another planet.", left: "cloud" },
    { years: 150_000_000_000, what: "Space has stretched so far that every galaxy outside our own group has gone from view, for good.", site: "Nobody new could ever find out that there was anywhere else.", left: "grain" },
    { years: 100_000_000_000_000, what: "The last stars go out.", site: "There's no light left to read this by.", left: "dark" },
];
const LAST = MOMENTS.length - 1;

const log = (y: number) => Math.log10(y + 1);
/** How many years ahead a place on the slider (0 to 1) is: the moments evenly spread along it. */
export function yearsAt(u: number) {
    const x = Math.max(0, Math.min(1, u)) * LAST;
    const i = Math.min(LAST - 1, Math.floor(x));
    const [a, b] = [log(MOMENTS[i].years), log(MOMENTS[i + 1].years)];
    return 10 ** (a + (b - a) * (x - i)) - 1;
}
export const placeOf = (i: number) => i / LAST;
/** A place set by hand, put exactly on a moment if it's all but there. */
export const snapped = (u: number) => (Math.abs(u * LAST - Math.round(u * LAST)) < 0.03 ? Math.round(u * LAST) / LAST : u);
/** The latest thing to have happened by then. (What moves the slider rounds its place: a hair short of a moment is at it.) */
export const momentAt = (u: number) => Math.min(LAST, Math.floor(u * LAST + 1e-3));

const three = (n: number) => Number(n.toPrecision(3)).toLocaleString("en-US");
export function sayYears(y: number) {
    if (y < 0.05) return "Today";
    if (y < 1) return "Within a year";
    for (const [size, name] of [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"]] as const) if (y >= size) return `In ${three(y / size)} ${name} years`;
    const n = y < 10 ? Math.round(y) : Number(y.toPrecision(y < 1000 ? 2 : 3));
    return `In ${n.toLocaleString("en-US")} ${n === 1 ? "year" : "years"}`;
}
/** The year by today's calendar, while that still means anything. */
export const calendar = (y: number, from: number) => (y < 0.05 || y >= 1e6 ? null : `The year ${y < 8000 ? Math.floor(from + y) : Math.round(Number((from + y).toPrecision(3))).toLocaleString("en-US")}`);

// ---- what's to be seen ---------------------------------------------------------------

/** 0 before `a` years, 1 after `b`, and even in between, by the number of noughts. */
const over = (y: number, a: number, b: number) => {
    const t = Math.max(0, Math.min(1, (log(y) - log(a)) / (log(b) - log(a))));
    return t * t * (3 - 2 * t);
};
const between = (a: number, b: number, k: number) => a + (b - a) * k;
type Rgb = [number, number, number];
const blend = (a: Rgb, b: Rgb, k: number) => a.map((v, i) => between(v, b[i], k)) as Rgb;

const YELLOW: Rgb = [1, 0.8, 0.5];
const RED: Rgb = [1, 0.2, 0.045];
const DWARF: Rgb = [0.75, 0.85, 1];
/** The Sun: how wide (a share of the picture's height), its colour, and how far through blowing itself away it is. */
export function sunAt(y: number) {
    const swell = over(y, 5e9, 7.59e9);
    if (y < 7.6e9) return { radius: between(between(0.028, 0.034, over(y, 1e8, 1.1e9)), 0.78, swell ** 3), glow: blend(YELLOW, RED, over(y, 5e9, 6.6e9)), nova: 0, light: 1 };
    const nova = Math.min(1, (y - 7.6e9) / 0.4e9);
    if (nova < 1) return { radius: 0.78, glow: RED, nova: Math.max(0.001, nova), light: 1 };
    return { radius: 0.009, glow: DWARF, nova: 0, light: 1 - over(y, 3e10, 3e12) };
}

export const EARTHS = ["now", "one", "dry", "burnt", "molten"] as const;
/** How much of each picture of the Earth shows, each over the last; and of the Earth at all. */
export function earthAt(y: number) {
    return { faces: [1, over(y, 6e7, 2.4e8), over(y, 6.5e8, 1.1e9), over(y, 2.2e9, 4.6e9), over(y, 6.4e9, 7.3e9)], there: 1 - over(y, 7.45e9, 7.59e9) };
}

/** Which moment it is by then: the latest to have come. (By the number of noughts, with a hair to spare, as the slider has.) */
export const momentIn = (years: number) => Math.max(0, MOMENTS.findLastIndex((m) => log(m.years) <= log(years) + 1e-3));
/** The sky: how far its stars have moved from today's, and how much light is left in it. */
export const skyAt = (y: number) => ({ moved: over(y, 2e4, 1.2e5), light: 1 - over(y, 1e12, 1e14) });
