import { SEATS, type You } from "@/lib/tickets";
import type { View } from "./use-sale";

// What a sale showed, said once it's over for you.

const whole = new Intl.NumberFormat("en-US");
export const say = (n: number) => whole.format(n);
type On = Extract<View, { at: "on" }>;

function missed(view: On, why: Extract<You, { where: "missed" }>["why"]) {
    if (why === "too slow") return "The time ran out, and your seats went back on sale. That's what stops anyone from sitting on them without paying.";
    if (!view.guard.queue) return `The site was so busy turning people away that it hardly sold anything. ${say(view.counts.errors)} pages failed, and it was luck who got through.`;
    return `There were ${SEATS} seats, and you were number ${say(view.drawn)}. A queue is fair, but it can't make more seats.`;
}
export function lessonOf(view: On): string | null {
    const { you, guard, counts } = view;
    if (you.where === "missed") return missed(view, you.why);
    if (you.where !== "got") return null;
    if (you.shared) return "You paid, and so did somebody else, for the same seats. Nothing was keeping them for you while you paid.";
    if (!guard.queue) return `You got through by luck. ${say(counts.errors)} pages failed for everyone else, because pressing again and again is what keeps a site busy.`;
    if (!guard.hold) return "You were lucky: nobody else paid for the same seats while you did. Look for red ones, sold twice over.";
    return "The waiting room let people in only as fast as the site could serve them, and your seats were kept for you while you paid.";
}
/** What to try after it. */
export function nextOf({ guard }: On) {
    if (guard.queue && guard.hold) return "Now try it without the waiting room, or without the hold.";
    return "Now switch it back on, and see the difference.";
}
