// Realistic worlds for the journeys' 2D drawings (./journeys.tsx): each is a
// 512 px picture (public/arcade/isro/world-*.webp), an orthographic view of
// its real map lit by the Sun, and then only scaled each frame.
//
// - The Earth: NASA's Blue Marble (the arcade's earth-day.webp) with its
//   clouds and, on the night side, city lights; turned so India faces you
// - The Moon and Mars: their real maps (public/arcade), Mars turned to show
//   Valles Marineris
// - The Sun: no map, so granulation from noise, darkening toward the limb as
//   the real Sun's does, white-yellow at the centre to orange at the edge
// The sunlight comes from the left and a little behind, so each world shows
// a lit crescent-to-gibbous face with a soft terminator.
//
// The pictures were drawn once from the maps, pixel by pixel, by code that
// used to run here on every visit (it's in this file's history): the maps are
// several times their size, and drawing them held up the globe above.

import { renderSunDisc } from "@/lib/sun-disc";

export type BodyKey = "earth" | "moon" | "mars" | "sun";

const SIZE = 512;

function loadWorld(key: "earth" | "moon" | "mars"): Promise<HTMLCanvasElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
            const c = document.createElement("canvas");
            c.width = c.height = SIZE;
            c.getContext("2d")!.drawImage(img, 0, 0);
            resolve(c);
        };
        img.onerror = reject;
        img.src = `/arcade/isro/world-${key}.webp`;
    });
}

/** Halving copies down to 8 px, largest first: drawing a 512 px world at 16 px in one step scrambles it. */
function mips(c: HTMLCanvasElement) {
    const out = [c];
    while (out[out.length - 1].width > 8) {
        const prev = out[out.length - 1];
        const m = document.createElement("canvas");
        m.width = m.height = prev.width / 2;
        const g = m.getContext("2d")!;
        g.imageSmoothingQuality = "high";
        g.drawImage(prev, 0, 0, m.width, m.height);
        out.push(m);
    }
    return out;
}

const loading: Partial<Record<"earth" | "moon" | "mars", Promise<HTMLCanvasElement[]>>> = {};

/** Every world (fetched once per page; each appears as soon as it's ready). */
export function loadBodies(onReady: (key: BodyKey, sizes: HTMLCanvasElement[]) => void) {
    onReady("sun", mips(renderSunDisc(SIZE)));
    for (const k of ["earth", "moon", "mars"] as const) {
        const world = (loading[k] ??= loadWorld(k).then(mips));
        world.then((sizes) => onReady(k, sizes)).catch(() => {});
    }
}
