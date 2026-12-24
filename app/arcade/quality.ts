import type * as THREE from "three";

// Automatic quality: a game that can't keep up draws a little less sharply,
// a step at a time, until it can. It watches the frames as they come; if a step
// down doesn't make them come any faster, the picture's sharpness wasn't what
// held it back (a phone saving power draws 30 a second whatever happens), so
// the step is undone and it leaves things alone.

const STEPS = [1, 0.8, 0.64, 0.5];
const SLOW_MS = 21; // slower than about 48 frames a second
const WINDOW = 90; // frames looked at together
// (kept for the visit: the next game starts where the last one settled)
let settled = 0;

export function makeQuality(renderer: THREE.WebGLRenderer, onChange?: (ratio: number) => void) {
    const full = Math.min(window.devicePixelRatio || 1, 2);
    let step = settled;
    let done = false;
    let sum = 0;
    let n = 0;
    let skip = 60; // (the first moments are loading, not playing)
    let before = 0; // how long frames took before the last step down
    const apply = () => {
        const ratio = Math.max(0.75, full * STEPS[step]);
        renderer.setPixelRatio(ratio);
        onChange?.(ratio);
    };
    if (step) apply();
    return {
        /** Each drawn frame's length, in milliseconds. */
        frame(ms: number) {
            if (done) return;
            // a stall (the tab was away, a picture arrived) says nothing
            if (ms > 250) {
                sum = n = 0;
                skip = 20;
                return;
            }
            if (skip > 0) return void skip--;
            sum += ms;
            if (++n < WINDOW) return;
            const avg = sum / n;
            sum = n = 0;
            skip = 10;
            if (before) {
                // did the last step help?
                if (avg > before * 0.93) {
                    step = Math.max(0, step - 1);
                    settled = step;
                    done = true;
                    apply();
                    return;
                }
                before = 0;
            }
            if (avg > SLOW_MS && step < STEPS.length - 1) {
                before = avg;
                step++;
                settled = step;
                apply();
            }
        },
        get step() {
            return step;
        },
    };
}
