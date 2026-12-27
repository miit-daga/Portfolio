// Straight up from a town (app/up): what's passed at every height, what the air is like
// there, and where to look from so the town and the edge of the world are both in sight.

export const RADIUS = 6371;
const RAD = Math.PI / 180;

export type Stop = { km: number; name: string; says: string };
export const STOPS: Stop[] = [
    { km: 0.25, name: "", says: "" },
    { km: 0.83, name: "The tallest building", says: "The tip of the Burj Khalifa, in Dubai, is this high. From here up, nothing anyone has built is standing on the ground." },
    { km: 2, name: "In among the clouds", says: "The small white ones of a fine day float about here. A fluffy little cloud weighs some 500 tonnes, spread so thin that it stays up." },
    { km: 8.85, name: "The top of Everest", says: "Two thirds of the air is already below you. People who climb this high can stay for minutes, not hours." },
    { km: 11.3, name: "Planes, and one vulture", says: "Airliners cruise here. In 1973 one of them hit a Rüppell's vulture at 11,300 metres, over Ivory Coast. No bird is known to have flown higher." },
    { km: 19, name: "Where you'd need a suit", says: "The air is so thin that water boils at the warmth of your body. The sky has begun to go dark, in the middle of the day." },
    { km: 41.4, name: "The highest jump", says: "In 2014 Alan Eustace hung under a balloon up here, let go, and fell for four and a half minutes. He broke the sound barrier on the way down." },
    { km: 100, name: "The edge of space", says: "There's no line, so people drew one. You could drive this far in an hour or so, if only your car went up." },
    { km: 420, name: "The space station", says: "People have lived up here without a break since November 2000. They go round the whole Earth every hour and a half." },
    { km: 1400, name: "As high as anyone orbits", says: "In 2024 the four people of Polaris Dawn went this far up. Nobody had been higher since the last trip to the Moon, in 1972." },
    { km: 20200, name: "Your phone looks up to here", says: "The dot on your map comes from satellites at this height. Each one says what time it is, and your phone works out where it must be to hear them just so." },
    { km: 35786, name: "Where satellites stand still", says: "Up here, going round once takes exactly a day, so a satellite stays over the same spot. That's why a TV dish never has to move." },
    { km: 384400, name: "The Moon", says: "Everyone who has ever lived was born on that small blue light. In April 2026 the crew of Artemis II went a little farther than this, and took the picture you're about to see." },
];

/** The way is drawn so each stop is as far from the next; between two, it goes up by as many times. */
export function kmAt(u: number) {
    const i = Math.max(0, Math.min(STOPS.length - 2, Math.floor(u)));
    const t = Math.max(0, Math.min(1, u - i));
    return STOPS[i].km * (STOPS[i + 1].km / STOPS[i].km) ** t;
}

// ---- the air -----------------------------------------------------------------------------

/** The standard atmosphere: from each height, how warm it is there and how fast that changes. */
const LAYERS: [km: number, kelvin: number, perKm: number][] = [[0, 288.15, -6.5], [11, 216.65, 0], [20, 216.65, 1], [32, 228.65, 2.8], [47, 270.65, 0], [51, 270.65, -2.8], [71, 214.65, -2]];
const FALLS = 34.163; // K per km: the pull on air, against its spring
/** How much of the ground's air there still is over you, 0 to 1, and how cold it is (null once there's too little to be cold). */
export function airAt(km: number): { left: number; celsius: number | null } {
    let left = 1;
    for (let i = 0; i < LAYERS.length; i++) {
        const [from, warm, per] = LAYERS[i];
        const top = Math.min(km, LAYERS[i + 1]?.[0] ?? 86);
        if (top < from) break;
        const there = warm + per * (top - from);
        left *= per ? (there / warm) ** (-FALLS / per) : Math.exp((-FALLS * (top - from)) / warm);
        if (km <= top) return { left, celsius: there - 273.15 };
    }
    return { left: left * Math.exp(-(km - 86) / 6), celsius: null };
}

/** How far along the ground it is to the edge of what can be seen. */
export const seesKm = (km: number) => RADIUS * Math.acos(RADIUS / (RADIUS + km));
/** How strongly the Earth still pulls, next to on the ground. */
export const pullAt = (km: number) => (RADIUS / (RADIUS + km)) ** 2;

// ---- where to look from ------------------------------------------------------------------

export const FOV = 50; // degrees, top to bottom
const EDGE_UP = 15; // the world's edge is so far over the middle of the picture
const TOWN_DOWN = 13; // and the town so far under it

/** How far down from level the world's edge is, measured from straight down, in radians. */
const edgeAt = (km: number) => Math.asin(RADIUS / (RADIUS + km));

export type Eye = { km: number; /** how far from straight down the camera looks, in radians */ tilt: number; /** how far south of the town it hangs, in radians round the Earth */ back: number };
/** Both the edge and the town in sight, while there's room for both; then straight down on the whole of it. */
export function eyeAt(km: number): Eye {
    const edge = edgeAt(km);
    const tilt = Math.max(0, edge - EDGE_UP * RAD);
    const down = Math.max(0, tilt - TOWN_DOWN * RAD);
    // (how far round the Earth something is that's seen so far from straight down)
    const back = Math.asin(Math.min(1, ((RADIUS + km) / RADIUS) * Math.sin(down))) - down;
    return { km, tilt, back };
}
/** Where on the picture a spot straight over the town is, `up` km high: in half heights from the middle, up being up; null if it's behind. */
export function overTown(eye: Eye, up: number) {
    const [r, h] = [RADIUS + up, RADIUS + eye.km];
    const [north, down] = [r * Math.sin(eye.back), h - r * Math.cos(eye.back)];
    const [c, s] = [Math.cos(eye.tilt), Math.sin(eye.tilt)];
    const [ahead, over] = [north * s + down * c, north * c - down * s];
    return ahead <= 0 ? null : over / ahead / Math.tan((FOV / 2) * RAD);
}

// ---- the satellite pictures ----------------------------------------------------------------

export const FINEST = 14;
export const COARSEST = 6;
export const ACROSS = 4; // tiles to a level's side
export const LEVELS = FINEST - COARSEST + 1;
/** Where on the flat map of the world (0 to 1 each way, from the top left) a place is. */
export function onMap({ lat, lon }: { lat: number; lon: number }) {
    const s = Math.sin(Math.max(-85, Math.min(85, lat)) * RAD);
    return { x: lon / 360 + 0.5, y: 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) };
}
/** The square of tiles round a place at one zoom: its first tile, and where the place is on it, 0 to 1. */
export function levelRound(place: { lat: number; lon: number }, z: number) {
    const n = 2 ** z;
    const { x, y } = onMap(place);
    const x0 = Math.round(x * n) - ACROSS / 2;
    const y0 = Math.max(0, Math.min(n - ACROSS, Math.round(y * n) - ACROSS / 2));
    return { x0, y0, at: { x: (x * n - x0) / ACROSS, y: (y * n - y0) / ACROSS } };
}
/** From what height a level is worth having: when a dot of it is about a dot of the screen. */
export const wantedFrom = (z: number) => 0.6 * 2 ** (FINEST - z);
