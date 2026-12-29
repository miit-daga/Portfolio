import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { CLOSE_SET, CLOSE_UPS, LEFT, ORDER, PAD, RIGHT, SLOT, leaveAt, mergeAt, rowOf, type Fit } from "./layout";
import { makeLine, type Line } from "./line";

// The film: a few of the merges told in turn, near by and at their own pace, however fast the
// page is scrolled. The project's line is broken; the light on it goes round by Miit's branch,
// and mends it on the way. Then back out to the whole graph, where the others draw themselves.
// Everything is put back as it was when it's taken down, so what's left is the page's own.

gsap.registerPlugin(ScrambleTextPlugin);

const TOLD = 3.5; // seconds for each
const [GOES, LEAVES, RUNS] = [0.1, 0.75, 2]; // in each: the light sets off, it leaves the line, and how long it goes on from there
const FINALE = CLOSE_UPS.length * TOLD;

// (four different sides, always: the browser shortens those that are alike, and then GSAP can't go from one to the other)
const wiped = (part: number) => `inset(-1px ${(101 - part * 102).toFixed(2)}% -2px -1% round 16px)`;

/** The camera: which way across it looks, at which row, how near, and how it leans in as a merge lands. */
function camera(world: HTMLElement, fit: Fit) {
    const [near, height] = fit === CLOSE_SET ? [2.6, 200] : [1.9, 134];
    const cam = { x: 0, row: 0, lean: 0, close: 1 };
    const look = () => {
        const w = world.clientWidth;
        const z = near * (1 + cam.lean);
        const x = Math.min(0, Math.max(w - w * z, w * 0.5 - (cam.x / 100) * w * z));
        const y = height - (PAD + cam.row * fit.ROW + fit.LINE) * z;
        const { close } = cam;
        world.style.transform = `translate(${(x * close).toFixed(2)}px,${(y * close).toFixed(2)}px) scale(${(1 + (z - 1) * close).toFixed(4)})`;
    };
    return { cam, look };
}

function parts(card: HTMLElement) {
    const all = (q: string) => gsap.utils.toArray<HTMLElement>(q, card);
    const stories = all("[data-story]").map((el) => {
        const of = (q: string) => gsap.utils.toArray<HTMLElement>(q, el);
        return { el, who: of("[data-who]"), words: of("[data-word]"), box: of("[data-box]"), after: of("[data-after]") };
    });
    return { all, stories, rows: all("[data-row]"), bars: all("[data-bar]"), wrong: all("[data-wrong]"), right: all("[data-right]") };
}
type Parts = ReturnType<typeof parts>;

function windBack({ all, rows, stories }: Parts) {
    gsap.set(all("[data-only]"), { display: "contents" });
    gsap.set(all("[data-name]"), { autoAlpha: 0 });
    gsap.set([...rows, ...all("[data-fault],[data-ring],[data-spark],[data-light]")], { opacity: 0 });
    stories.forEach((s) => gsap.set(s.after, { clipPath: wiped(0) }));
}

type Scene = { tl: gsap.core.Timeline; p: Parts; k: number; i: number; line: Line; at: number };

/** What's said: whose it is, what was wrong, and what came out. */
function say({ tl, p, k, at }: Scene) {
    const s = p.stories[k];
    tl.set(s.el, { autoAlpha: 1 }, at);
    tl.from(s.who, { x: -24, opacity: 0, duration: 0.45, ease: "power3.out" }, at + 0.05);
    tl.from(s.words, { yPercent: 60, opacity: 0, duration: 0.45, ease: "power3.out", stagger: 0.02 }, at + 0.12);
    tl.from(s.box, { y: 26, opacity: 0, duration: 0.5, ease: "power3.out" }, at + 0.35);
    tl.to(s.el, { opacity: 0, duration: 0.25 }, at + TOLD - 0.25).set(s.el, { visibility: "hidden" }, at + TOLD);
    tl.to(p.bars[k], { scaleX: 1, duration: TOLD, ease: "none" }, at);
}

/** The light comes to where the line is broken, goes round, and on: faster and faster, without a stop. Returns when it's back on the line. */
function run({ tl, p, i, line, at }: Scene) {
    const [from, to] = [leaveAt(i), mergeAt(i)];
    const next = ORDER.findIndex((u, n) => n > i && u.project === ORDER[i].project);
    const on = Math.min(to + SLOT * 3, next < 0 ? Infinity : leaveAt(next)); // (out of the picture by then)
    const lands = LEAVES + RUNS * Math.sqrt((to - from) / (on - from));
    tl.set(line, { x: Math.max(LEFT, from - SLOT * 1.5) }, at);
    tl.to(line.light, { opacity: 1, duration: 0.3 }, at + GOES).to(line.light, { opacity: 0, duration: 0.2 }, at + LEAVES + RUNS - 0.2);
    tl.to(line, { x: from, duration: LEAVES - GOES, ease: "power1.out" }, at + GOES);
    tl.to(line, { x: on, duration: RUNS, ease: "power1.in" }, at + LEAVES);
    const fault = p.all(`[data-fault="${i}"]`);
    tl.to(fault, { opacity: 1, duration: 0.3, ease: "power1.in" }, at + 0.3).to(fault, { opacity: 0.55, duration: 0.16, ease: "sine.inOut", repeat: 7, yoyo: true }, at + 0.6);
    return at + lands;
}

/** Back on the line: it all swells a little and settles, and what came out before becomes what does now. */
function land({ tl, p, k, i }: Scene, cam: { lean: number }, t: number) {
    tl.to(p.wrong, { opacity: 1, duration: 0.5, ease: "sine.inOut" }, t - 1.2).to(p.wrong, { opacity: 0, duration: 0.7, ease: "sine.inOut" }, t - 0.4);
    tl.to(p.right, { opacity: 1, duration: 0.5, ease: "sine.inOut" }, t - 0.2).to(p.right, { opacity: 0, duration: 1.1, ease: "sine.inOut" }, t + 0.3);
    tl.to(cam, { lean: 0.07, duration: 0.55, ease: "sine.inOut" }, t - 0.4).to(cam, { lean: 0, duration: 1, ease: "sine.inOut" }, t + 0.15);
    tl.fromTo(p.all(`[data-ring="${i}"]`), { scale: 0.5, opacity: 0.8 }, { scale: 5, opacity: 0, duration: 1.2, ease: "power2.out", immediateRender: false }, t);
    p.all(`[data-spark="${i}"]`).forEach((s, n, { length }) => {
        const [turn, far] = [(n / length) * Math.PI * 2 + 0.2, n % 2 ? 40 : 24];
        tl.fromTo(s, { x: 0, y: 0, opacity: 0.9 }, { x: Math.cos(turn) * far, y: Math.sin(turn) * far, opacity: 0, duration: n % 2 ? 1.2 : 0.95, ease: "power2.out", immediateRender: false }, t);
    });
    tl.to(p.stories[k].after, { clipPath: wiped(1), duration: 0.6, ease: "power2.inOut" }, t - 0.25);
}

/** Back out, to all of them: those not told yet are drawn on the way, all together. */
function finale(tl: gsap.core.Timeline, p: Parts, lines: Line[], cam: { close: number }) {
    tl.to(p.all("[data-stories]"), { autoAlpha: 0, duration: 0.3 }, FINALE);
    tl.to(cam, { close: 0, duration: 1.4, ease: "power2.inOut" }, FINALE - 0.2);
    tl.to(p.rows, { opacity: 1, duration: 0.5 }, FINALE);
    tl.to(p.all("[data-name]"), { autoAlpha: 1, duration: 0.6 }, FINALE + 0.6);
    lines.forEach((line, r) => {
        const starts = FINALE + 0.35 + r * 0.08;
        tl.to(line, { x: RIGHT, duration: 1.7, ease: "sine.inOut" }, starts);
        tl.to(line.light, { opacity: 1, duration: 0.2 }, starts).to(line.light, { opacity: 0, duration: 0.3 }, starts + 1.45);
    });
}

/** The film, wound back to its start and not running yet; `onEnd` once it's all been told. */
export function makeFilm(card: HTMLElement, fit: Fit, onEnd: () => void) {
    const world = card.querySelector<HTMLElement>("[data-world]")!;
    const { cam, look } = camera(world, fit);
    const tl = gsap.timeline({ paused: true, onUpdate: look, onComplete: onEnd });
    let lines: Line[] = [];
    const ctx = gsap.context(() => {
        const p = parts(card);
        lines = p.rows.map((row) => makeLine(row, row.dataset.row ?? "", fit));
        // (on a phone it's further down, and out of the way)
        const panel = fit === CLOSE_SET ? p.all("[data-panel]") : [];
        windBack(p);
        gsap.set(panel, { autoAlpha: 0 });
        CLOSE_UPS.forEach((merge, k) => {
            const [i, r, at] = [ORDER.indexOf(merge), rowOf(merge.project), k * TOLD];
            const middle = (leaveAt(i) + mergeAt(i)) / 2;
            if (k) tl.to(cam, { x: middle - SLOT * 0.25, row: r, duration: 0.7, ease: "power2.inOut" }, at - 0.25);
            else Object.assign(cam, { x: middle - SLOT * 0.25, row: r });
            tl.to(cam, { x: middle + SLOT * 0.1, duration: TOLD - 0.8, ease: "sine.inOut" }, at + 0.5);
            tl.to(p.rows[r], { opacity: 1, duration: 0.4 }, at);
            if (k < CLOSE_UPS.length - 1) tl.to(p.rows[r], { opacity: 0, duration: 0.25 }, at + TOLD - 0.25);
            const scene = { tl, p, k, i, line: lines[r], at };
            say(scene);
            land(scene, cam, run(scene));
        });
        finale(tl, p, lines, cam);
        tl.to(panel, { autoAlpha: 1, duration: 0.6 }, FINALE + 1);
        look();
    }, card);
    return {
        play: () => void tl.play(),
        pause: () => void tl.pause(),
        /** To one of them. */
        go: (k: number) => void tl.play(k * TOLD + (k ? 0.01 : 0)),
        now: () => Math.min(CLOSE_UPS.length - 1, Math.floor(tl.time() / TOLD)),
        end: () => {
            tl.kill();
            ctx.revert();
            lines.forEach((l) => l.clear());
            world.style.transform = "";
        },
    };
}
export type Film = ReturnType<typeof makeFilm>;

/** The panel's "after" puts itself right, out of the "before". */
export function decode(el: HTMLElement, from: string, to: string) {
    el.textContent = from;
    gsap.to(el, { duration: 0.8, delay: 0.15, ease: "none", overwrite: true, scrambleText: { text: to, chars: "\\u0123456789abcdef", speed: 0.5 } });
}
