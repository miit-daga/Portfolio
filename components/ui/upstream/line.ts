import { gsap } from "gsap";
import { LEFT, ORDER, RIGHT, SLOT, leaveAt, mergeAt, type Fit } from "./layout";

// One project's line, as it is once the light that runs along it has come as far as `x`, in %
// of the graph: the light goes round by each of Miit's branches, and what's behind it is
// drawn. All of it follows from `x`, so nothing starts or stops by itself.

/** Shown from the left, so much of it. */
const shown = (part: number) => `inset(-8px ${(100 - part * 100).toFixed(2)}% -9px -1%)`;
const within = (v: number) => Math.min(1, Math.max(0, v));
const pop = gsap.parseEase("back.out(1.6)");
const STEPS = 60;

function readBranch(row: HTMLElement, i: number) {
    const one = (q: string) => row.querySelector<HTMLElement>(`[data-${q}="${i}"]`);
    const path = row.querySelector<SVGPathElement>(`[data-branch="${i}"] path`)!;
    const length = path.getTotalLength();
    // how far below the line it is, for each step across
    const down = new Array<number>(STEPS + 1).fill(0);
    for (let n = 0; n <= STEPS * 3; n++) {
        const { x, y } = path.getPointAtLength((length * n) / (STEPS * 3));
        down[Math.round((x / 100) * STEPS)] = y;
    }
    return { from: leaveAt(i), to: mergeAt(i), down, branch: one("branch"), fault: one("fault"), commit: one("commit"), number: one("number"), land: one("land") };
}

export function makeLine(row: HTMLElement, project: string, fit: Fit) {
    const all = (q: string) => [...row.querySelectorAll<HTMLElement>(q)];
    const [[line], [mine], [light], [tail], dots] = ["[data-line]", "[data-mine]", "[data-light]", "[data-tail]", "[data-dot]"].map(all);
    const places = dots.map((d) => Number(d.dataset.dot));
    const branches = ORDER.flatMap((u, i) => (u.project === project ? [readBranch(row, i)] : []));
    const touched = new Set<HTMLElement>();
    const put = (el: HTMLElement | null, style: Partial<CSSStyleDeclaration>) => {
        if (!el) return;
        touched.add(el);
        Object.assign(el.style, style);
    };
    const grown = (el: HTMLElement | null, part: number) => put(el, { transform: `scale(${pop(within(part)).toFixed(3)})` });
    let at = LEFT;
    const draw = () => {
        let below = 0;
        put(line, { clipPath: shown((at - LEFT) / (RIGHT - LEFT)) });
        put(mine, { clipPath: shown(within((at - branches[0].to) / (RIGHT - branches[0].to))) });
        dots.forEach((d, n) => grown(d, (at - places[n]) / 1.2));
        for (const b of branches) {
            const part = within((at - b.from) / (b.to - b.from));
            const middle = (b.from + b.to) / 2;
            if (part > 0 && part < 1) below = b.down[Math.round(part * STEPS)];
            put(b.branch, { clipPath: shown(part) });
            put(b.fault, { clipPath: `inset(-20px -20px -21px ${(part * 100).toFixed(2)}%)` });
            grown(b.commit, (at - middle) / (SLOT * 0.12));
            grown(b.number, (at - middle) / (SLOT * 0.24));
            grown(b.land, (at - b.to + SLOT * 0.06) / (SLOT * 0.4));
        }
        put(light, { left: `${at}%`, top: `${fit.LINE + below}px` });
        put(tail, { opacity: String(1 - within((below / fit.DIP) * 3)) });
    };
    draw();
    return {
        light,
        get x() { return at; },
        set x(v: number) {
            at = v;
            draw();
        },
        /** As the page had it. */
        clear: () => {
            touched.forEach((el) => Object.assign(el.style, { clipPath: "", transform: "", opacity: "" }));
            Object.assign(light.style, { left: "", top: `${fit.LINE}px` });
        },
    };
}
export type Line = ReturnType<typeof makeLine>;
