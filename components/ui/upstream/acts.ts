import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";

// How each scene gets to its end (scenes.tsx): the bug as it happens, and, once it's merged,
// the same again coming out right. Whatever they start from is put back by whoever runs them.

gsap.registerPlugin(ScrambleTextPlugin);

type Act = (tl: gsap.core.Timeline, q: (selector: string) => HTMLElement[], merged: boolean) => void;
const OUT = "power3.out";
const POP = "back.out(2)";
/** What it was before it went wrong, or right: neither red nor green. */
const PLAIN = { backgroundColor: "rgba(255,255,255,0.05)" };

const lint: Act = (tl, q, merged) => {
    if (!merged) tl.from(q("[data-row]"), { opacity: 0, x: -10, duration: 0.35, ease: OUT, stagger: 0.09 });
    tl.from(q("[data-status]"), { ...PLAIN, color: "transparent", duration: 0.01 }, merged ? 0.75 : 1.5);
    tl.fromTo(q("[data-scan]"), { xPercent: -100, x: 0, opacity: 1 }, { x: () => (q("[data-scan]")[0].parentElement?.clientWidth ?? 600) + 112, duration: 1, ease: "sine.inOut" }, merged ? 0 : 0.6).set(q("[data-scan]"), { opacity: 0 });
    if (!merged) return;
    tl.from(q("[data-useless]"), { textDecorationColor: "transparent", duration: 0.35 }, 0.5);
    tl.from(q("[data-message]"), { opacity: 0, y: 12, duration: 0.45, ease: OUT }, 0.85);
};

const stock: Act = (tl, q, merged) => {
    const [[screen], [stored], [packet]] = ["[data-screen]", "[data-stored]", "[data-packet]"].map(q);
    const end = stored.textContent;
    const say = (el: HTMLElement, text: string | null, at: number) => tl.set(el, { textContent: text }, at).fromTo(el, { yPercent: -18, opacity: 0.2 }, { yPercent: 0, opacity: 1, duration: 0.35, ease: POP, immediateRender: false }, at);
    tl.set([screen, stored], { textContent: "10" }, 0);
    q("[data-step]").forEach((s, n) => tl.fromTo(s, { opacity: 0.35 }, { opacity: 1, duration: 0.25 }, 0.3 + n * 0.6));
    say(screen, "3", 0.35);
    say(screen, "5", 0.95);
    tl.fromTo(packet, { opacity: 0, xPercent: -50, yPercent: -50, x: 0 }, { opacity: 1, duration: 0.2 }, 1.55).to(packet, { x: () => (packet.parentElement?.clientWidth ?? 400) * 0.36, duration: 0.55, ease: "power2.inOut" }, 1.6).to(packet, { opacity: 0, scale: 0.6, duration: 0.15 }, 2.1);
    say(stored, end, 2.15);
    tl.from(q("[data-db]"), { ...PLAIN, duration: 0.35 }, 2.15).from(stored, { color: "#ffffff", duration: 0.35 }, 2.15);
    if (!merged) tl.fromTo(q("[data-db]"), { x: -7 }, { x: 0, duration: 0.6, ease: "elastic.out(1,0.22)", immediateRender: false }, 2.2);
    if (merged) tl.timeScale(1.35);
};

const shop: Act = (tl, q, merged) => {
    q("[data-pay]").forEach((p, n) => tl.from(p, { opacity: 0, x: -14, duration: 0.35, ease: OUT }, 0.2 + n * (merged ? 0.3 : 0.55)));
    q("[data-log]").forEach((l, n) => tl.from(l, { opacity: 0, x: 24, duration: 0.4, ease: OUT }, 0.4 + n * 0.3));
    tl.from(q("[data-silence]"), { opacity: 0, duration: 0.6 }, 1.9);
};

const heard: Act = (tl, q, merged) => {
    // (without the fix it goes right by where the test is listening)
    tl.from(q("[data-line]"), merged ? { y: -26, opacity: 0, duration: 0.5, ease: OUT } : { x: () => (window.innerWidth < 640 ? 0 : -(q("[data-line]")[0].parentElement?.offsetWidth ?? 300)), y: () => (window.innerWidth < 640 ? -110 : 0), opacity: 0, duration: 1, ease: "power2.inOut" }, merged ? 0.15 : 0.5);
    tl.from(q("[data-verdict]"), { opacity: 0, y: 12, duration: 0.4, ease: POP }, merged ? 0.7 : 1.7);
};

const filter: Act = (tl, q, merged) => {
    const [photo, pass, out] = ["[data-photo]", "[data-pass]", "[data-out]"].map(q);
    tl.fromTo(pass, { opacity: 1, top: "0%" }, { top: merged ? "0%" : "62%", duration: merged ? 0.35 : 0.9, ease: "none" }, 0.2).to(pass, { opacity: 0, duration: 0.1 });
    if (merged) tl.from(photo, { opacity: 0, scale: 1.08, duration: 0.6, ease: OUT }, 0);
    else {
        // (it goes off as an old television does)
        tl.fromTo(photo, { opacity: 1, scaleY: 1, scaleX: 1, filter: "brightness(1)" }, { scaleY: 0.012, filter: "brightness(6)", duration: 0.16, ease: "power2.in" }, 1.1).to(photo, { scaleX: 0, duration: 0.18, ease: "power2.in" }).to(photo, { opacity: 0, duration: 0.01 });
        tl.from(q("[data-dead]"), { opacity: 0, duration: 0.4 }, 1.6);
    }
    tl.from(out, { opacity: 0, y: 8, duration: 0.35, ease: OUT, stagger: 0.25 }, merged ? 0.5 : 1.55);
};

const trip: Act = (tl, q, merged) => {
    const [words] = q("[data-words]");
    const text = words.textContent ?? "";
    if (merged) tl.fromTo(words, { scrambleText: { text } }, { duration: 1.1, ease: "none", scrambleText: { text, chars: "\\u0123456789abcdef", speed: 0.6 } }, 0);
    else {
        tl.from(q("[data-ask]"), { opacity: 0, y: 10, duration: 0.4, ease: OUT }, 0.1);
        tl.from(q("[data-question]"), { opacity: 0, y: 24, scale: 0.97, transformOrigin: "0 0", duration: 0.5, ease: POP }, 0.6);
    }
    tl.from(q("[data-answer]"), { opacity: 0, duration: 0.5 }, merged ? 1.1 : 1.5);
};

const prices: Act = (tl, q, merged) => {
    const [value] = q("[data-value]");
    const box = q("[data-highest]");
    if (merged) {
        tl.to(q('[data-tag="none"]'), { opacity: 0.35, duration: 0.3, yoyo: true, repeat: 1 }, 0.1);
        tl.fromTo(q('[data-tag="1799"]'), { y: 0 }, { y: -8, duration: 0.25, ease: "power2.out", yoyo: true, repeat: 1 }, 0.45);
        tl.from(value, { opacity: 0, yPercent: 30, duration: 0.45, ease: POP }, 0.7).from(box, { ...PLAIN, duration: 0.4 }, 0.7);
        return;
    }
    const end = value.textContent;
    tl.set(value, { textContent: "₹1,799" }, 0).from([value, ...box], { color: "#ffffff", duration: 0.2 }, 1.5).from(box, { ...PLAIN, duration: 0.3 }, 1.5);
    tl.fromTo(q("[data-falls]"), { opacity: 1, y: 0, rotate: 0, transformOrigin: "0 0" }, { rotate: 24, duration: 0.35, ease: "power2.in" }, 0.7).to(q("[data-falls]"), { y: 150, opacity: 0, rotate: 48, duration: 0.45, ease: "power2.in" });
    tl.set(value, { textContent: end }, 1.5).fromTo(value, { x: -9 }, { x: 0, duration: 0.6, ease: "elastic.out(1,0.22)", immediateRender: false }, 1.5);
};

const ACTS: Record<number, Act> = { 13419: lint, 16973: stock, 19014: shop, 19103: heard, 27357: filter, 14311: trip, 14279: trip, 669: prices };

/** One scene's timeline, not running yet; made inside a gsap.context, which undoes it. */
export function makeAct(stage: HTMLElement, pr: number, merged: boolean) {
    // (flat moves: with 3D ones each part would get a layer of its own on the graphics chip, and
    // the browser would lay out the layers of the whole long page again, which blinks)
    const tl = gsap.timeline({ paused: true, defaults: { force3D: false } });
    const q = (selector: string) => gsap.utils.toArray<HTMLElement>(selector, stage);
    ACTS[pr]?.(tl, q, merged);
    tl.from(q("[data-says]"), { opacity: 0, y: 14, duration: 0.45, ease: OUT }, merged ? 0.3 : 0);
    return tl;
}
export const inContext = (make: () => void, el: HTMLElement) => gsap.context(make, el);
