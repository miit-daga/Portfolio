// A globe looked at from far off: which way is up on it, and what's where on the screen.
// Places are arrows from the middle of the Earth: x to where the equator meets Greenwich,
// z to the north pole.

export type Arrow = [x: number, y: number, z: number];
export type Place = { lat: number; lon: number };
const RAD = Math.PI / 180;

export const dot = (a: Arrow, b: Arrow) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const long = (a: Arrow) => Math.sqrt(dot(a, a));
export const unit = (a: Arrow): Arrow => [a[0] / long(a), a[1] / long(a), a[2] / long(a)];

export const arrowTo = ({ lat, lon }: Place): Arrow => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
export function placeOf(a: Arrow): Place {
    const [x, y, z] = unit(a);
    return { lat: Math.asin(z) / RAD, lon: Math.atan2(y, x) / RAD };
}

/** Looking straight down on a place: right, up, and out towards the eye. */
export function eyeOver({ lat, lon }: Place) {
    const [a, b] = [lat * RAD, lon * RAD];
    const right: Arrow = [-Math.sin(b), Math.cos(b), 0];
    const up: Arrow = [-Math.sin(a) * Math.cos(b), -Math.sin(a) * Math.sin(b), Math.cos(a)];
    return { right, up, out: arrowTo({ lat, lon }) };
}
export type Eye = ReturnType<typeof eyeOver>;

/** Where a place is on the disc, 1 being its edge; null on the far side. */
export function onDisc(eye: Eye, p: Place) {
    const a = arrowTo(p);
    return dot(a, eye.out) < 0.02 ? null : { x: dot(a, eye.right), y: dot(a, eye.up) };
}
/** What place is there on the disc; null off its edge. */
export function underPoint(eye: Eye, x: number, y: number): Place | null {
    const d = x * x + y * y;
    if (d >= 1) return null;
    const z = Math.sqrt(1 - d);
    const [r, u, o] = [eye.right, eye.up, eye.out];
    return placeOf([r[0] * x + u[0] * y + o[0] * z, r[1] * x + u[1] * y + o[1] * z, r[2] * x + u[2] * y + o[2] * z]);
}
