import { FINEST, levelRound } from "@/lib/up";

/** Which tiles the streets are drawn from: two each way, round the place. */
export function streetsRound(place: { lat: number; lon: number }) {
    const { x0, y0 } = levelRound(place, FINEST);
    // (the middle two of the four each way)
    return { x0: x0 + 1, y0: y0 + 1 };
}
