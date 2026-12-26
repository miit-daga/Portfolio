// How the resume opens, once a session (components/ui/arrival.tsx): the rocket it's
// aboard (cabin.tsx) lifts off. The cabin shakes; past its window go the launch
// tower, the clouds and the whole sky, down to black. Then the engine stops: the
// computer and its disks come up off the console, weightless, and the Earth comes into
// view. The computer is starting up all the while, so the resume is there no later.
//
// The movements are the browser's own, worked out ahead. They use `translate` and
// `rotate`, which add to whatever `transform` the parts have already.

const LIFT = 350; // the engine lights
const STOP = 2350; // and stops
const MS = 3500;
const PICTURE_MS = 700; // how long to wait for the cabin's picture, at most

const parts = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-arrive="${name}"]`)];
const from = (el: HTMLElement, frames: Keyframe[], duration: number, delay = 0, easing = "ease-out") => el.animate(frames, { duration, delay, easing, fill: "both" });

/** How hard it shakes (0 to 1): at once as the engine lights, then easing off with the air. */
export const rumble = (ms: number) => {
    if (ms < LIFT || ms > STOP) return 0;
    const t = (ms - LIFT) / (STOP - LIFT);
    return Math.min(1, (ms - LIFT) / 220) * (1 - 0.62 * t);
};

/** The shaking itself, `px` at its hardest; `seed` so no two parts shake alike. */
export function shaking(px: number, seed: number): Keyframe[] {
    const steps = Math.round(MS / 33);
    return Array.from({ length: steps + 1 }, (_, i) => {
        const k = rumble((i / steps) * MS);
        const [x, y, r] = [1.7, 2.9, 2.3].map((f, n) => Math.sin(i * f + seed * (n + 1)) * Math.cos(i * 0.83 * f + seed));
        return { offset: i / steps, translate: `${(x * px * k).toFixed(2)}px ${(y * px * k).toFixed(2)}px`, rotate: `${(r * px * 0.035 * k).toFixed(3)}deg` };
    });
}

/** Everything from the pad to space, one above the other, for the window to pass. */
function sky() {
    const el = document.createElement("div");
    const cloud = (x: number, y: number, w: number, o: number) => `radial-gradient(${w}% ${(w * 0.028).toFixed(2)}% at ${x}% ${y}%, rgba(255,255,255,${o}), transparent)`;
    const clouds = [cloud(70, 83, 65, 0.9), cloud(20, 79.5, 75, 0.95), cloud(75, 77, 70, 0.95), cloud(30, 74, 80, 1), cloud(78, 71.5, 60, 0.9), cloud(15, 69, 55, 0.8), cloud(60, 66, 80, 0.9), cloud(35, 61, 60, 0.6), cloud(85, 57, 50, 0.4)];
    el.style.cssText = `position:absolute;inset:auto 0 0 0;height:900%;background:${clouds.join()},linear-gradient(0deg,#cfe3f2 0%,#a9d0ee 8%,#6fb1e6 22%,#3a86cf 38%,#1b55a3 52%,#0c2c66 66%,#050e28 80%,#01030a 90%)`;
    // the tower beside it, on the pad
    const tower = document.createElement("div");
    tower.style.cssText =
        "position:absolute;bottom:0;left:6.5%;width:8%;height:15%;border:solid #7e2a1c;border-width:0 5px;background:repeating-linear-gradient(0deg,#8f3323 0 5px,transparent 5px 62px),repeating-linear-gradient(52deg,transparent 0 44px,#7e2a1c 44px 48px),repeating-linear-gradient(-52deg,transparent 0 44px,#7e2a1c 44px 48px)";
    el.append(tower);
    return el;
}

/** What the page opens from. */
function black() {
    const el = document.createElement("div");
    el.style.cssText = "position:fixed;inset:0;z-index:60;pointer-events:none;background:#000";
    document.body.append(el);
    return el;
}

/** The engine's light, on the cabin from below. */
function fire() {
    const el = document.createElement("div");
    el.style.cssText = "position:absolute;inset:0;mix-blend-mode:screen;background:radial-gradient(80% 60% at 50% 108%,rgba(255,150,60,0.55),rgba(255,120,40,0.16) 55%,transparent)";
    return el;
}
const flicker = (): Keyframe[] => Array.from({ length: 36 }, (_, i) => ({ offset: i / 35, opacity: rumble((i / 35) * MS) * (0.72 + 0.28 * Math.sin(i * 2.4) * Math.cos(i * 1.1)) }));

export function launch() {
    const [heavens, light, dark] = [sky(), fire(), black()];
    parts("outside")[0]?.append(heavens);
    parts("shell")[0]?.append(light);
    const up: Keyframe[] = Array.from({ length: 31 }, (_, i) => ({ offset: i / 30, translate: `0 ${((800 / 9) * (i / 30) ** 2.3).toFixed(3)}%` }));
    const floats = (rise: number, turn: number): Keyframe[] => [
        { translate: "0 0", rotate: "0deg", easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
        { translate: `0 ${-rise}px`, rotate: `${turn}deg`, offset: 0.45, easing: "ease-in-out" },
        { translate: "0 0", rotate: "0deg" },
    ];
    const all = [
        from(dark, [{ opacity: 1 }, { opacity: 0 }], 450),
        ...parts("shell").map((el) => from(el, shaking(5, 1), MS, 0, "linear")),
        ...parts("computer").map((el) => from(el, shaking(3.5, 4), MS, 0, "linear")),
        ...parts("floats").map((el) => from(el, floats(20, -0.9), MS - STOP, STOP)),
        ...parts("disk").map((el, i) => from(el, floats(16 + ((i * 7) % 5) * 5, i % 2 ? 9 : -8), MS - STOP - 180, STOP + (i % 4) * 45)),
        ...parts("header").map((el) => from(el, [{ opacity: 0 }, { opacity: 1 }], 500, 200)),
        from(heavens, [{ opacity: 1 }, { opacity: 0 }], 900, STOP + 50, "ease-in-out"),
        from(heavens, up, STOP - LIFT + 150, LIFT, "linear"),
        from(light, flicker(), MS, 0, "linear"),
    ];
    // (all of it waits a moment for the cabin's picture, never long)
    all.forEach((a) => a.pause());
    const go = () => all.forEach((a) => a.playState === "paused" && a.play());
    const picture = parts("picture")[0] as HTMLImageElement | undefined;
    void Promise.race([picture?.decode().catch(() => {}), new Promise((done) => window.setTimeout(done, PICTURE_MS))]).then(go);
    return {
        all,
        stop: () => {
            heavens.remove();
            light.remove();
            dark.remove();
        },
    };
}
