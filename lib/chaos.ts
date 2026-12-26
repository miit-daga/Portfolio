import { SERVERS, type Backend, type Part } from "@/lib/backend";

// Something let loose in the machinery (app/break): every few seconds it breaks a part at
// random, or puts one right. Netflix does this to its own servers (Chaos Monkey), on
// purpose, to be sure that a part can go without anyone watching a film noticing.

const PARTS: Part[] = [...SERVERS, "cache", "db"];
const MOST = 2; // broken at once: past that there's nothing to learn

const down = (b: Backend) => PARTS.filter((p) => !b.up[p]);
export const broken = (b: Backend) => down(b).length + (b.slow() ? 1 : 0);

function mendOne(b: Backend, which: number) {
    const all = down(b);
    if (b.slow() && (which >= all.length || !all.length)) b.setSlow(false);
    else b.flip(all[which % all.length]);
}
export function mendAll(b: Backend) {
    while (broken(b)) mendOne(b, 0);
}

/** One turn of it. */
export function mischief(b: Backend, random: () => number = Math.random) {
    const n = broken(b);
    if (n >= MOST || (n > 0 && random() < 0.45)) return mendOne(b, Math.floor(random() * n));
    const could = PARTS.filter((p) => b.up[p]);
    const pick = Math.floor(random() * (could.length + 1));
    if (could[pick]) b.flip(could[pick]);
    else if (b.slow()) b.setSlow(false);
    else b.setSlow(true);
}
