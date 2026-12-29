// A number in a Mongoose document, set and added to before it's saved (app/bugs): what the
// document says, and what's sent to the database. As Document.prototype.$inc has it, with
// Miit's fix or without.

export type Counter = {
    /** what the document says */
    shows: number;
    /** whether it's been changed since it was last saved */
    touched: boolean;
    /** how much is to be added, if that's all that's to be sent */
    adds: number | null;
};
export const freshCounter = (stored: number): Counter => ({ shows: stored, touched: false, adds: null });

export function setTo(c: Counter, value: number): Counter {
    // (set to what it is already, it hasn't changed)
    if (value === c.shows && !c.touched) return c;
    return { shows: value, touched: true, adds: null };
}
export function add(c: Counter, much: number, fixed: boolean): Counter {
    // The fix: a number that was set stays set, and isn't turned into one that's only added to
    const keepsSet = fixed && c.touched && c.adds === null;
    return { shows: c.shows + much, touched: true, adds: keepsSet ? null : (c.adds ?? 0) + much };
}

export type Sent = { $set: number } | { $inc: number } | null;
export function toSend(c: Counter): Sent {
    if (!c.touched) return null;
    return c.adds === null ? { $set: c.shows } : { $inc: c.adds };
}
/** What the database holds once it has done as it's told. */
export function afterSaving(stored: number, sent: Sent) {
    if (!sent) return stored;
    return "$set" in sent ? sent.$set : stored + sent.$inc;
}
