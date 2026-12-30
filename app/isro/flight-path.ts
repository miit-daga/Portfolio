import * as THREE from "three";
import { dayAt } from "./flight-day";

// Chandrayaan-3's way to the Moon, to scale, for ./moon-flight-scene.ts and
// ./rides.ts. One unit is the Earth's radius; every orbit has its real size and shape
// (ISRO's figures, the same as the replay's) and the Moon its real size and distance.
// `p`, 0 to 1, is how far through the flight it is.
//
// Angles in the Earth-Moon plane run eastward from the direction of the Moon when the
// craft gets there. Seen from there the Sun hardly moves in the forty days, and the
// Moon comes round to the meeting place, as it did.

export const KM = 1 / 6371;
export const RAD = Math.PI / 180;
export const R_MOON = 1737 * KM;
export const flat = (deg: number, el = 0) => new THREE.Vector3(Math.cos(el * RAD) * Math.cos(deg * RAD), Math.sin(el * RAD), -Math.cos(el * RAD) * Math.sin(deg * RAD));

// Sriharikota, 40 degrees of orbit short of the first low point; that and its
// latitude tilt the orbit by 21.6 degrees (the real one: 21.3)
export const PAD = { lat: 13.72, lon: 80.23, before: 40 };
const TILT = Math.asin(Math.sin(PAD.lat * RAD) / Math.sin(PAD.before * RAD));
export const U = new THREE.Vector3(1, 0, 0);
const V = new THREE.Vector3(0, Math.sin(TILT), -Math.cos(TILT));
const inPlane = (deg: number, r: number) => U.clone().multiplyScalar(Math.cos(deg * RAD) * r).addScaledVector(V, Math.sin(deg * RAD) * r);
export const PAD_AT = inPlane(180 - PAD.before, 1);
export const PAD_DEG = Math.atan2(-PAD_AT.z, PAD_AT.x) / RAD;

// The Moon, where the last orbit's far end meets it, its near side to the Earth
export const MOON = new THREE.Vector3((6371 + 369328 + 164) * KM + R_MOON, 0, 0);
// Its orbits go over the poles. The first is met on the side facing the Earth; from
// there they come round, a little each time, to pass over the landing site (69.37 S, 32.32 E)
export const SITE = { lat: -69.37, lon: 32.32 };
const H = flat(180 + SITE.lon);
const DOWN = new THREE.Vector3(0, -1, 0);
const over = (deg: number, r: number) => MOON.clone().addScaledVector(H, Math.cos(deg * RAD) * r).addScaledVector(DOWN, Math.sin(deg * RAD) * r);
export const SITE_AT = over(-SITE.lat, R_MOON);

/** Round an orbit from its low point, as Kepler has it: [toward the far end, across], for a fraction of its period. */
function kepler(rp: number, ra: number, f: number): [number, number] {
    const a = (rp + ra) / 2;
    const e = (ra - rp) / (ra + rp);
    const M = f * Math.PI * 2;
    let E = M;
    for (let i = 0; i < 14; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    return [-a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E)];
}
export const roundEarth = (lo: number, hi: number, f: number) => {
    const [x, y] = kepler(1 + lo * KM, 1 + hi * KM, f);
    return U.clone().multiplyScalar(x).addScaledVector(V, -y);
};
export const roundMoon = (lo: number, hi: number, f: number, turned = 1) => {
    const [x, y] = kepler(R_MOON + lo * KM, R_MOON + hi * KM, f);
    return MOON.clone().addScaledVector(turned === 1 ? H : flat(180 + SITE.lon * turned), -x).addScaledVector(DOWN, y);
};

export const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

// The legs, by when each begins and ends in p
// (`e`: how stretched the orbit is, to draw its tight turns as finely as its long sides)
export type Leg = { from: number; to: number; e?: number; at: (f: number) => THREE.Vector3 };
const stretch = (r: number, lo: number, hi: number) => ((hi - lo) * KM) / (2 * r + (hi + lo) * KM);
const earthLeg = (from: number, to: number, lo: number, hi: number): Leg => ({ from, to, e: stretch(1, lo, hi), at: (f) => roundEarth(lo, hi, f) });
const moonLeg = (from: number, to: number, lo: number, hi: number, turn: [number, number] = [1, 1]): Leg => ({ from, to, e: stretch(R_MOON, lo, hi), at: (f) => roundMoon(lo, hi, f, turn[0] + (turn[1] - turn[0]) * f) });
export const LEGS: Leg[] = [
    { from: 0.025, to: 0.09, at: (f) => inPlane(180 - PAD.before + PAD.before * f * f, 1 + 170 * KM * smooth(0, 0.8, f)) },
    earthLeg(0.09, 0.15, 170, 36500),
    earthLeg(0.15, 0.2, 173, 41762),
    earthLeg(0.2, 0.25, 226, 41603),
    earthLeg(0.25, 0.3, 228, 51400),
    earthLeg(0.3, 0.355, 233, 71351),
    earthLeg(0.355, 0.42, 236, 127603),
    { from: 0.42, to: 0.6, at: (f) => roundEarth(288, 369328, f * 0.5) },
    moonLeg(0.6, 0.68, 164, 18074, [0, 0.4]),
    moonLeg(0.68, 0.73, 170, 4313, [0.4, 0.75]),
    moonLeg(0.73, 0.77, 174, 1437, [0.75, 1]),
    moonLeg(0.77, 0.81, 153, 163),
    moonLeg(0.81, 0.885, 153, 163),
    // the powered descent, from 30 km (its way down stretched out, to be seen)
    { from: 0.885, to: 0.955, at: (f) => over(-SITE.lat * f, R_MOON + 30 * KM * (1 - f * f)) },
];
export const SEPARATION = 0.858; // (on the side the camera sees)


const MEETS = 22.2;
/** How far the Moon still has to come round to the meeting place, in degrees (0 once the craft is there). */
export const moonShort = (p: number) => Math.min(0, dayAt(p) - MEETS) * 13.18;

/** Where the craft is. */
export function craftAt(p: number) {
    const leg = LEGS.find((l) => p < l.to) ?? LEGS[LEGS.length - 1];
    return leg.at(THREE.MathUtils.clamp((p - leg.from) / (leg.to - leg.from), 0, 1));
}

// The Sun: a July afternoon at Sriharikota (2:35 pm), and a day's worth further round
// each day; at the Moon, from just past full round to the morning of the landing
export const sunAtEarth = (p: number) => flat(PAD_DEG - 38.75 + 24 * smooth(0.09, 0.6, p), 21);
export const sunAtMoon = (p: number) => (p < 0.6 ? flat(PAD_DEG - 38.75 + 24 * smooth(0.09, 0.6, p) + 4, 0) : flat(132 - 219 * THREE.MathUtils.clamp((p - 0.6) / 0.29, 0, 1), 0));
