import * as A from "astronomy-engine";
import { AU_KM, LIGHT_KM_S, PROXIMA_KM, type Places } from "@/lib/light-mail";
import { VOYAGER, voyagerAu } from "@/lib/voyager";

// How far light sent from the Earth now has to go to meet each place in the slowest inbox
// (app/lightspeed): not to where it is, but to where it will be by then, since all of them
// move meanwhile. Server-side, for the ephemeris. Vectors are from the Sun, in AU, in a frame
// that stays still (equator and equinox of 2000).

type Vec = { x: number; y: number; z: number };

const bodyAt = (b: A.Body) => (t: Date): Vec => A.HelioVector(b, t);

function voyagerAt(t: Date): Vec {
    const r = voyagerAu(t);
    const ecliptic = new A.Vector(r * Math.cos(VOYAGER.lat) * Math.cos(VOYAGER.lon), r * Math.cos(VOYAGER.lat) * Math.sin(VOYAGER.lon), r * Math.sin(VOYAGER.lat), new A.AstroTime(t));
    return A.RotateVector(A.Rotation_ECL_EQJ(), ecliptic);
}

/** From where the Earth is now to where something will be when the light gets there (km). */
export function reach(at: (t: Date) => Vec, now: Date): number {
    const e = bodyAt(A.Body.Earth)(now);
    let km = 0;
    // (each guess at when says better where, and so when: four settle it to well under a metre)
    for (let i = 0; i < 4; i++) {
        const p = at(new Date(now.getTime() + (km / LIGHT_KM_S) * 1000));
        km = Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) * AU_KM;
    }
    return km;
}

export function placesAt(now: Date): Places {
    const to = (b: A.Body) => reach(bodyAt(b), now);
    return {
        moon: to(A.Body.Moon),
        mercury: to(A.Body.Mercury),
        venus: to(A.Body.Venus),
        mars: to(A.Body.Mars),
        jupiter: to(A.Body.Jupiter),
        saturn: to(A.Body.Saturn),
        uranus: to(A.Body.Uranus),
        neptune: to(A.Body.Neptune),
        pluto: to(A.Body.Pluto),
        voyager: reach(voyagerAt, now),
        // (its own motion, in four years, is less than how well its distance is known)
        proxima: PROXIMA_KM,
    };
}
