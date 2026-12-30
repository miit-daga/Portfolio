import * as THREE from "three";
import { eciToEcf, gstime, propagate, type SatRec } from "satellite.js";
import type { Satellite } from "@/lib/isro/satellites";

// Where the satellites are, for ./satellites-globe.tsx and ./satellites-scene.ts,
// worked out with SGP4 (satellite.js). The scene is Earth-fixed: the Earth's radius
// is 1, y is north, longitude 0 on +x and 90° east on -z, as the texture wraps.

export const R_KM = 6371;
export const RAD = Math.PI / 180;

export type Live = { sat: Satellite; rec: SatRec; periodMin: number };
/** Up with the Earth's turning (or nearly), rather than racing round it. */
export const keepsPace = (l: Live) => l.periodMin > 1000;

export const toScene = (p: { x: number; y: number; z: number }, out = new THREE.Vector3()) => out.set(p.x / R_KM, p.z / R_KM, -p.y / R_KM);
export const placeAt = (lat: number, lon: number, high = 1, out = new THREE.Vector3()) =>
    out.set(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD)).multiplyScalar(high);

/** Where a satellite is at a moment, Earth-fixed km, or null if its orbit can't be worked out. */
export function whereAt(rec: SatRec, date: Date) {
    const pv = propagate(rec, date);
    const p = pv?.position;
    const v = pv?.velocity;
    if (!p || typeof p === "boolean" || !v || typeof v === "boolean") return null;
    return { ecf: eciToEcf(p, gstime(date)), speed: Math.hypot(v.x, v.y, v.z) };
}

/** One lap of its orbit from `from` (ms), in `steps`, as it lies among the stars: the Earth's turning left out. */
export function lapOf(l: Live, from: number, steps: number) {
    const lap: THREE.Vector3[] = [];
    for (let k = 0; k <= steps; k++) {
        const p = propagate(l.rec, new Date(from + (k / steps) * l.periodMin * 60_000))?.position;
        lap.push(p && typeof p !== "boolean" ? toScene(p) : (lap[k - 1]?.clone() ?? new THREE.Vector3()));
    }
    return lap;
}
/** One lap as seen from the ground: for one that keeps pace with the Earth, the small loop or figure-eight it traces. */
export function loopOf(l: Live, from: number, steps: number) {
    const loop: THREE.Vector3[] = [];
    for (let k = 0; k <= steps; k++) {
        const w = whereAt(l.rec, new Date(from + (k / steps) * l.periodMin * 60_000));
        if (w) loop.push(toScene(w.ecf));
    }
    return loop;
}
/** How far the stars' frame is turned from the Earth's at a moment, about the poles. */
export const starsTurn = (t: number) => -gstime(new Date(t));
