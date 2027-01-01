import type { Frame } from "./moon-flight-scene";

// ./moon-flight.tsx as a film: which picture is on at each point of the scroll, and
// the words over it. Lengths are in screens of scroll.

// The flight seen from far off, from one p to another, and between those the rides
// beside the craft (./rides.ts), each while the far view stands almost still
type Piece = { p: [number, number]; long: number; ride?: number };
const PIECES: Piece[] = [
    { p: [0, 0.045], long: 0.45 },
    { p: [0.045, 0.055], long: 1.3, ride: 0 },
    { p: [0.055, 0.197], long: 1.1 },
    { p: [0.197, 0.203], long: 1.25, ride: 1 },
    { p: [0.203, 0.47], long: 2.4 },
    { p: [0.47, 0.476], long: 1.15, ride: 2 },
    { p: [0.476, 0.594], long: 1 },
    { p: [0.594, 0.602], long: 1.35, ride: 3 },
    { p: [0.602, 0.856], long: 1.65 },
    { p: [0.856, 0.862], long: 1.45, ride: 4 },
    { p: [0.862, 0.885], long: 0.2 },
    // the first of the way down
    { p: [0.885, 0.951], long: 1.3 },
];
const STARTS = PIECES.reduce<number[]>((all, x) => [...all, all[all.length - 1] + x.long], [0]);
const FLIGHT = STARTS[STARTS.length - 1];
const LANDING = 6.9;
export const FILM = FLIGHT + LANDING;
const DISSOLVE = 0.28;
const within = (x: number) => Math.min(1, Math.max(0, x));

/** What's on, `s` screens in. */
export function frameAt(s: number): Frame {
    const landing = (s - FLIGHT + DISSOLVE) / DISSOLVE;
    // (the far view carries on as the landing dissolves in over it)
    const way = PIECES[PIECES.length - 1];
    const p0 = way.p[0] + (way.p[1] - way.p[0]) * within((s - STARTS[PIECES.length - 1]) / way.long);
    if (landing > 0) return { p: p0, q: within((s - FLIGHT + DISSOLVE) / (LANDING + DISSOLVE - 0.1)), left: 1 - within(landing) };
    const k = Math.max(0, STARTS.findIndex((x) => s < x) - 1);
    const { p, long, ride } = PIECES[k];
    const f = within((s - STARTS[k]) / long);
    const at = p[0] + (p[1] - p[0]) * f;
    if (ride === undefined) return { p: at, left: 1 };
    const [from, to] = [s - STARTS[k], STARTS[k + 1] - s];
    return { p: at, ride: { i: ride, r: f }, left: 1 - within(Math.min(from, to) / DISSOLVE) };
}

/** Where in the film the far view is at `p`. */
const on = (p: number) => {
    const k = PIECES.findIndex((x) => p <= x.p[1]);
    return STARTS[k] + ((p - PIECES[k].p[0]) / (PIECES[k].p[1] - PIECES[k].p[0])) * PIECES[k].long;
};
const riding = (i: number): [number, number] => {
    const k = PIECES.findIndex((x) => x.ride === i);
    return [STARTS[k] + 0.12, STARTS[k + 1] - 0.05];
};
const down = (a: number, b: number): [number, number] => [FLIGHT + a, FLIGHT + b];

/** The words: from and to (in screens), and what they say. */
export const STOPS: { at: [number, number]; date: string; title: string; text: string; note?: string }[] = [
    { at: [0, on(0.045)], date: "14 July 2023, 2:35 pm", title: "Sriharikota", text: "LVM3, ISRO's heaviest rocket, lifts off with Chandrayaan-3." },
    { at: riding(0), date: "Three minutes and a quarter later", title: "Above the air", text: "115 km up, there's nothing left for the nose cone to keep off, and it falls away. Those are that afternoon's clouds.", note: "Photographed by the Suomi NPP satellite. NASA EOSDIS" },
    { at: [on(0.068), on(0.19)], date: "14 to 18 July", title: "Not straight to the Moon", text: "Its rocket can't throw it that far. So it circles the Earth, and stretches the orbit a little each time round." },
    { at: riding(1), date: "18 July", title: "A push at the lowest point", text: "It fires its engine as it skims past, about 230 km up, where it's fastest and a push counts for most." },
    { at: [on(0.23), on(0.405)], date: "20 to 25 July", title: "Every burn stretches the orbit", text: "After five of them, the far end reaches a third of the way to the Moon." },
    { at: [on(0.418), on(0.469)], date: "1 August, just after midnight", title: "One last push", text: "This one reaches the Moon, which is still coming round to meet it." },
    { at: riding(2), date: "1 to 5 August", title: "Engine off", text: "Nothing to do but fall, for almost five days, with the Earth shrinking behind." },
    { at: [on(0.49), on(0.58)], date: "The real distance, to scale", title: "384,000 km", text: "About thirty Earths, side by side." },
    { at: riding(3), date: "5 August, 7:12 pm", title: "Caught by the Moon", text: "It turns engine first and brakes for 31 minutes, and the Moon's gravity takes hold." },
    { at: [on(0.65), on(0.84)], date: "6 to 16 August", title: "Now the other way", text: "Each burn shrinks the orbit, from 18,000 km out to about 160." },
    { at: riding(4), date: "17 August", title: "Vikram lets go", text: "The lander separates, with the Pragyan rover folded inside. The module that brought it stays in orbit." },
    { at: [on(0.892), on(0.94)], date: "23 August, 5:44 pm", title: "Nineteen minutes, on its own", text: "30 km up and doing 1.68 km a second, Vikram turns its engines forward and brakes. It flies itself from here." },
    { at: down(0.12, 1.55), date: "Eleven and a half minutes later", title: "Tipping upright", text: "With 28 km left, it still does 336 m a second along the ground. As that goes, it swings its engines round to point down." },
    { at: down(1.82, 2.87), date: "800 m up", title: "It stops, and hangs there", text: "Two of the four engines go off. Twelve seconds on the other two, and it starts straight down." },
    { at: down(3.27, 4.27), date: "150 m up", title: "Looking for clear ground", text: "It hovers again, up to 22 seconds, while a camera checks below for boulders and craters." },
    { at: down(4.67, 5.97), date: "The last 10 m", title: "Down at a walking pace", text: "About a metre a second, blowing the dust out flat: there's no air to hold it up." },
    { at: [FLIGHT + 6.27, FILM], date: "23 August, 6:03 pm", title: "Shiv Shakti point", text: "A soft landing at 69° south, the first ever near the Moon's south pole.", note: "The ground is the real one, photographed seven weeks before. NASA/GSFC/Arizona State University" },
];
