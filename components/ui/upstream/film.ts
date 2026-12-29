import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { CLOSE_SET, DOTS, LEFT, ORDER, PAD, RIGHT, SLOT, STORIES, leaveAt, mergeAt, rowOf, type Fit } from "./layout";

// The film: each merge told in turn, near by and at its own pace, however fast the page is
// scrolled. The project's line comes in and is broken; Miit's branch leaves it, and joins it
// again, and that mends it. Then the whole graph, as it stays. Everything is put back as it
// was when it's taken down, so what's left is the page's own.

gsap.registerPlugin(ScrambleTextPlugin);

const TOLD = 4.4; // seconds for each
const [GOES, LEAVES, LANDS] = [0.25, 1.35, 2.5]; // in each: the light sets off, the branch leaves, and it's merged
const FINALE = STORIES.length * TOLD;

// (four different sides, always: the browser shortens those that are alike, and then GSAP can't go from one to the other)
const shown = (part: number) => `inset(-8px ${(100 - part * 100).toFixed(2)}% -9px -1%)`;
/** Shown from the left as far as `x`, in % of the graph, for something reaching from `from` to the lines' end. */
const upTo = (x: number, from = LEFT) => shown(Math.max(0, x - from) / (RIGHT - from));
const wiped = (part: number) => `inset(-1px ${(101 - part * 102).toFixed(2)}% -2px -1% round 16px)`;

function parts(card: HTMLElement) {
    const all = (q: string) => gsap.utils.toArray<HTMLElement>(q, card);
    const rows = all("[data-row]").map((el) => {
        const of = (q: string) => gsap.utils.toArray<HTMLElement>(q, el);
        return { el, line: of("[data-line]"), mine: of("[data-mine]"), light: of("[data-light]"), dots: of("[data-dot]") };
    });
    const stories = all("[data-story]").map((el) => {
        const of = (q: string) => gsap.utils.toArray<HTMLElement>(q, el);
        return { el, who: of("[data-who]"), words: of("[data-word]"), box: of("[data-box]"), after: of("[data-after]") };
    });
    return { all, rows, stories, bars: all("[data-bar]"), wrong: all("[data-wrong]"), right: all("[data-right]") };
}
type Parts = ReturnType<typeof parts>;

/** The camera: which way across it looks, at which row, how near, and the push it gets as a merge lands. */
function camera(world: HTMLElement, fit: Fit) {
    const wide = fit === CLOSE_SET;
    const [near, height] = wide ? [2.6, 200] : [1.9, 134];
    const cam = { x: 0, row: 0, z: near, hit: 0, close: 1 };
    const look = () => {
        const w = world.clientWidth;
        const z = cam.z * (1 + cam.hit);
        const x = Math.min(0, Math.max(w - w * z, w * 0.5 - (cam.x / 100) * w * z));
        const y = height - (PAD + cam.row * fit.ROW + fit.LINE) * z;
        const { close } = cam;
        world.style.transform = `translate(${(x * close).toFixed(2)}px,${(y * close).toFixed(2)}px) scale(${(1 + (z - 1) * close).toFixed(4)})`;
    };
    return { cam, near, look };
}

function windBack({ all, rows, stories }: Parts) {
    gsap.set(all("[data-only]"), { display: "contents" });
    gsap.set(all("[data-name]"), { autoAlpha: 0 });
    gsap.set(all("[data-fault],[data-ring],[data-spark],[data-light]"), { opacity: 0 });
    gsap.set(all("[data-part],[data-land],[data-dot]"), { scale: 0 });
    gsap.set(all("[data-branch]"), { clipPath: shown(0) });
    rows.forEach((r) => {
        gsap.set(r.el, { opacity: 0 });
        gsap.set([...r.line, ...r.mine], { clipPath: upTo(0) });
    });
    stories.forEach((s) => gsap.set(s.after, { clipPath: wiped(0) }));
}

type Scene = { tl: gsap.core.Timeline; p: Parts; k: number; i: number; row: Parts["rows"][number]; first: boolean; at: number };

/** The line comes in from the left, a light ahead of it, and stops short where it's broken. */
function comeIn({ tl, p, i, row, first, at }: Scene) {
    const [from, to] = [Math.max(LEFT, leaveAt(i) - SLOT * 1.6), leaveAt(i)];
    const fault = p.all(`[data-fault="${i}"]`);
    const time = LEAVES - GOES - 0.3;
    if (first) {
        tl.fromTo(row.line, { clipPath: upTo(from) }, { clipPath: upTo(to), duration: time, ease: "none", immediateRender: false }, at + GOES);
        row.dots.forEach((d, n) => DOTS[n] < to && tl.to(d, { scale: 1, duration: 0.3, ease: "back.out(3)" }, at + GOES + time * Math.max(0, (DOTS[n] - from) / (to - from || 1))));
    }
    tl.fromTo(row.light, { left: `${from}%`, opacity: 1, scale: 1 }, { left: `${to}%`, duration: time, ease: "none", immediateRender: false }, at + GOES);
    tl.to(row.light, { opacity: 0, scale: 2.6, duration: 0.25 }, at + GOES + time);
    // (it flickers until it's mended)
    const broken = at + LEAVES - 0.35;
    tl.to(fault, { opacity: 1, duration: 0.08 }, broken).to(fault, { opacity: 0.4, duration: 0.11, ease: "steps(2)", repeat: 9, yoyo: true }, broken + 0.1);
    tl.to(p.wrong, { opacity: 1, duration: 0.4 }, broken);
}

/** His branch, out and back in. */
function goRound({ tl, p, i, at }: Scene) {
    tl.to(p.all(`[data-branch="${i}"]`), { clipPath: shown(1), duration: LANDS - LEAVES, ease: "sine.inOut" }, at + LEAVES);
    tl.to(p.all(`[data-part="${i}"]`), { scale: 1, duration: 0.5, ease: "back.out(2.6)", stagger: 0.1 }, at + (LEAVES + LANDS) / 2 - 0.1);
}

/** On a phone, two numbers side by side: the second is set lower on the graph, but here it takes its place, and the first makes way until the end. */
function makeWay(tl: gsap.core.Timeline, p: Parts) {
    const low = p.all("[data-lower]").filter((el) => parseFloat(getComputedStyle(el).marginTop) > 0);
    for (const el of low) {
        const i = Number(el.dataset.number);
        const at = STORIES.indexOf(ORDER[i]) * TOLD;
        const before = p.all(`[data-number="${i - 1}"]`);
        const drop = getComputedStyle(el).marginTop;
        gsap.set(el, { marginTop: 0 });
        tl.to(before, { opacity: 0, duration: 0.3 }, at + 0.1).to(before, { opacity: 1, duration: 0.4 }, FINALE + 0.4).to(el, { marginTop: drop, duration: 0.4 }, FINALE);
    }
}

/** Merged: the break is gone, his colour runs on along the line, and what came out before becomes what does now. */
function land({ tl, p, k, i, row, first, at }: Scene, cam: { hit: number }) {
    const t = at + LANDS;
    const [ring, sparks] = [`[data-ring="${i}"]`, `[data-spark="${i}"]`].map(p.all);
    tl.to(p.all(`[data-fault="${i}"]`), { opacity: 0, duration: 0.1 }, t + 0.01).to(p.wrong, { opacity: 0, duration: 0.3 }, t);
    tl.fromTo(p.right, { opacity: 1 }, { opacity: 0.22, duration: 1.1, ease: "power2.out", immediateRender: false }, t);
    tl.to(p.all(`[data-land="${i}"]`), { scale: 1, duration: 0.5, ease: "back.out(3.2)" }, t);
    tl.fromTo(ring, { scale: 0.4, opacity: 1 }, { scale: 6, opacity: 0, duration: 0.9, ease: "power2.out", immediateRender: false }, t);
    sparks.forEach((s, n) => {
        const [turn, far] = [(n / sparks.length) * Math.PI * 2 + 0.2, n % 2 ? 46 : 26];
        tl.fromTo(s, { x: 0, y: 0, opacity: 1 }, { x: Math.cos(turn) * far, y: Math.sin(turn) * far, opacity: 0, duration: n % 2 ? 0.95 : 0.7, ease: "power3.out", immediateRender: false }, t);
    });
    tl.fromTo(cam, { hit: 0.16 }, { hit: 0, duration: 0.8, ease: "power3.out", immediateRender: false }, t);
    const b = mergeAt(i);
    tl.fromTo(row.light, { left: `${b}%`, opacity: 1, scale: 1.2 }, { left: `${RIGHT}%`, duration: 0.9, ease: "power1.in", immediateRender: false }, t + 0.05);
    // (and what comes along it afterwards gets through)
    tl.fromTo(row.light, { left: `${Math.max(LEFT, b - SLOT * 1.8)}%`, scale: 1 }, { left: `${Math.min(RIGHT, b + SLOT * 2)}%`, duration: 0.85, ease: "none", immediateRender: false }, t + 1).to(row.light, { opacity: 0, duration: 0.1 });
    if (first) {
        tl.fromTo(row.mine, { clipPath: upTo(b, b) }, { clipPath: upTo(RIGHT, b), duration: 0.9, ease: "power1.in", immediateRender: false }, t + 0.05);
        tl.set(row.line, { clipPath: upTo(RIGHT) }, t).to(row.dots.filter((_, n) => DOTS[n] >= leaveAt(i)), { scale: 1, duration: 0.3, ease: "back.out(3)", stagger: 0.07 }, t + 0.05);
    }
    tl.to(p.stories[k].after, { clipPath: wiped(1), duration: 0.65, ease: "power3.inOut" }, t + 0.05);
}

/** What's said meanwhile: whose it is, what was wrong, and what came out. */
function say({ tl, p, k, first, at }: Scene) {
    const s = p.stories[k];
    tl.set(s.el, { autoAlpha: 1 }, at);
    if (first) tl.from(s.who, { x: -30, opacity: 0, duration: 0.5, ease: "power3.out" }, at + 0.1);
    tl.from(s.words, { yPercent: 70, opacity: 0, duration: 0.5, ease: "power3.out", stagger: 0.035 }, at + 0.3);
    tl.from(s.box, { y: 34, opacity: 0, duration: 0.55, ease: "power3.out" }, at + 0.8);
    tl.to([...s.words, ...s.box], { opacity: 0, duration: 0.25 }, at + TOLD - 0.27);
    tl.to(p.right, { opacity: 0, duration: 0.25 }, at + TOLD - 0.27).set(s.el, { autoAlpha: 0 }, at + TOLD - 0.01);
    tl.to(p.bars[k], { scaleX: 1, duration: TOLD, ease: "none" }, at);
}

/** Back out, to all of them. */
function finale(tl: gsap.core.Timeline, p: Parts, cam: { close: number }) {
    tl.to(p.all("[data-stories]"), { autoAlpha: 0, duration: 0.3 }, FINALE);
    tl.to(cam, { close: 0, duration: 1.5, ease: "power3.inOut" }, FINALE - 0.25);
    tl.to(p.rows.map((r) => r.el), { opacity: 1, duration: 0.5, stagger: { each: 0.1, from: "end" } }, FINALE);
    tl.to(p.all("[data-name]"), { autoAlpha: 1, duration: 0.5 }, FINALE + 0.6);
    tl.fromTo(p.all("[data-land]"), { scale: 1 }, { scale: 1.7, duration: 0.22, stagger: 0.07, repeat: 1, yoyo: true, ease: "power2.out", immediateRender: false }, FINALE + 0.9);
}

/** The film, wound back to its start and not running yet; `onEnd` once it's all been told. */
export function makeFilm(card: HTMLElement, fit: Fit, onEnd: () => void) {
    const world = card.querySelector<HTMLElement>("[data-world]")!;
    const { cam, near, look } = camera(world, fit);
    const tl = gsap.timeline({ paused: true, onUpdate: look, onComplete: onEnd });
    const ctx = gsap.context(() => {
        const p = parts(card);
        windBack(p);
        // (on a phone it's further down, and out of the way)
        const panel = fit === CLOSE_SET ? p.all("[data-panel]") : [];
        gsap.set(panel, { autoAlpha: 0 });
        STORIES.forEach((merge, k) => {
            const i = ORDER.indexOf(merge);
            const r = rowOf(merge.project);
            const [first, last, at] = [STORIES[k - 1]?.project !== merge.project, STORIES[k + 1]?.project !== merge.project, k * TOLD];
            const middle = (leaveAt(i) + mergeAt(i)) / 2;
            if (k) tl.to(cam, { x: middle, row: r, z: near, duration: first ? 0.7 : 1, ease: "power3.inOut" }, at - (first ? 0.25 : 0));
            else Object.assign(cam, { x: middle, row: r });
            if (first) tl.to(p.rows[r].el, { opacity: 1, duration: 0.35 }, at + 0.1);
            if (last && k < STORIES.length - 1) tl.to(p.rows[r].el, { opacity: 0, duration: 0.25 }, at + TOLD - 0.27);
            tl.to(cam, { z: near * 1.07, duration: TOLD - 1.3, ease: "none" }, at + 1);
            const scene = { tl, p, k, i, row: p.rows[r], first, at };
            say(scene);
            comeIn(scene);
            goRound(scene);
            land(scene, cam);
        });
        makeWay(tl, p);
        finale(tl, p, cam);
        tl.to(panel, { autoAlpha: 1, duration: 0.6 }, FINALE + 0.9);
        look();
    }, card);
    return {
        play: () => void tl.play(),
        pause: () => void tl.pause(),
        /** To one of them, or past the last, to them all. */
        go: (k: number) => void tl.play(k * TOLD + (k ? 0.01 : 0)),
        now: () => Math.min(STORIES.length - 1, Math.floor(tl.time() / TOLD)),
        end: () => {
            tl.kill();
            ctx.revert();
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
