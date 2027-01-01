// A concert's tickets going on sale (app/break): one house of seats, far more people than
// that, and everybody there on the stroke of ten. What a ticket site does about it is
// here: a waiting room that lets in only as many as it can serve, and a hold on whatever
// seat someone is looking at. Either can be left out, to see why they're there.

export const ROWS = 18;
export const ACROSS = 30;
export const SEATS = ROWS * ACROSS;
export const CROWDS = [{ name: "A quiet one", many: 180 }, { name: "A popular one", many: 900 }, { name: "Everybody's favourite", many: 25_000 }] as const;

const ROOM = 130; // served at once, and well
const LET_IN = 16; // a second, at most
const HOLD_S = 14; // how long a seat's kept for someone who hasn't paid (ten minutes, on a real one)
export const YOUR_HOLD_S = 40;
const LOOK_S = [1.5, 6]; // before choosing
const PAY_S = [3, 7];
const WALKS_OFF = 0.18; // of those who've chosen, never pay
const PAYS_S = 2.2; // how long your bank takes
export const MOST = 4; // seats to a person
const AGAIN_S = 2; // turned away, they press again
const SERVES = 34; // a second it can answer, when it isn't choking

export type Guard = { queue: boolean; hold: boolean };
type Shopper = { id: number; you: boolean; at: number; seats: number[]; paying: boolean; gives: boolean };
export type You =
    | { where: "waiting"; ahead: number }
    | { where: "outside"; tries: number }
    | { where: "choosing" }
    | { where: "holding"; seats: number[]; left: number | null }
    | { where: "paying"; seats: number[] }
    | { where: "got"; seats: number[]; shared: boolean }
    | { where: "missed"; why: "sold out" | "too slow" };
export type Sale = ReturnType<typeof startSale>;

type Hall = {
    random: () => number;
    guard: Guard;
    now: number;
    /** Who has each seat: how many have paid for it, and who's holding it. */
    sold: number[];
    held: (number | null)[];
    inside: Shopper[];
    /** Still to be served; with a waiting room, in order, you among them at `place` (counted from 0; null once you're in). */
    crowd: number;
    place: number | null;
    nextId: number;
    owed: number;
    errors: number;
    you: You;
    /** when you first got in, or were told you wouldn't */
    until: number;
};

const pick = (h: Hall, [from, to]: readonly number[]) => from + (to - from) * h.random();
const isFree = (h: Hall, s: number) => h.sold[s] === 0 && (h.held[s] === null || !h.guard.hold);
const freeSeats = (h: Hall) => h.sold.reduce((n, _, s) => n + (isFree(h, s) ? 1 : 0), 0);
/** Any seat at all that might yet be had: free, or only held. */
const mightBe = (h: Hall) => h.sold.some((n) => n === 0);

/** So many seats side by side, as near the front and the middle as there are. Fewer, if that's all there is. */
function bestTogether(h: Hall, many: number): number[] {
    // (not everyone sees the same ones as best: each looks over a few rows)
    const [row, side] = [Math.floor(h.random() ** 2 * ROWS), (h.random() - 0.5) * 10];
    let [best, found] = [Infinity, [] as number[]];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c + many <= ACROSS; c++) {
            const seats = Array.from({ length: many }, (_, i) => r * ACROSS + c + i);
            if (!seats.every((s) => isFree(h, s))) continue;
            const off = Math.abs(r - row) * 2.2 + r * 0.25 + Math.abs(c + many / 2 - ACROSS / 2 - side) * 0.55;
            if (off < best) [best, found] = [off, seats];
        }
    }
    return found.length || many === 1 ? found : bestTogether(h, many - 1);
}

const release = (h: Hall, who: Shopper) => who.seats.forEach((s) => h.held[s] === who.id && (h.held[s] = null));
function leave(h: Hall, who: Shopper) {
    release(h, who);
    h.inside = h.inside.filter((p) => p !== who);
}
function enter(h: Hall, you: boolean) {
    const who: Shopper = { id: h.nextId++, you, at: h.now + (you ? Infinity : pick(h, LOOK_S)), seats: [], paying: false, gives: h.random() > WALKS_OFF };
    h.inside.push(who);
    if (you) [h.you, h.place] = [{ where: "choosing" }, null];
}

/** One of the others gets on with it: chooses, and then pays, or lets the seats go. */
function goOn(h: Hall, who: Shopper) {
    if (!who.seats.length) {
        who.seats = bestTogether(h, 1 + Math.floor(h.random() * MOST));
        if (!who.seats.length) return leave(h, who);
        if (h.guard.hold) who.seats.forEach((s) => (h.held[s] = who.id));
        who.at = h.now + (who.gives ? pick(h, PAY_S) : HOLD_S);
        return;
    }
    if (who.gives) who.seats.forEach((s) => h.sold[s]++);
    // (with nothing held, a seat you already have the ticket for can still be paid for again)
    if (h.you.where === "got" && !h.you.shared && h.you.seats.some((s) => h.sold[s] > 1)) h.you = { ...h.you, shared: true };
    leave(h, who);
}

/** Lets people in: in order, and only as many as there's room for; or, with no waiting room, whoever's call happens to be answered. */
function letIn(h: Hall, dt: number) {
    if (h.guard.queue) {
        h.owed = Math.min(1.5, h.owed + LET_IN * dt);
        while (h.owed >= 1 && h.crowd > 0 && h.inside.length < ROOM && freeSeats(h) > 0) {
            h.owed--;
            h.crowd--;
            if (h.place !== null && h.place-- === 0) enter(h, true);
            else enter(h, false);
        }
        return;
    }
    // everyone presses, and presses again: the more there are, the less of it gets done
    const calls = (h.crowd / AGAIN_S) * dt;
    const choking = 1 + (h.crowd / AGAIN_S + h.inside.length) / (SERVES * 3);
    const answered = Math.min(calls, (SERVES / choking) * dt);
    h.errors += calls - answered;
    h.owed += answered;
    for (; h.owed >= 1 && h.crowd > (h.place === null ? 0 : 1); h.owed--) {
        h.crowd--;
        enter(h, false);
    }
}

/** What becomes of you, as time goes on. */
function seeToYou(h: Hall) {
    const me = h.inside.find((p) => p.you);
    if (h.place !== null) {
        if (!mightBe(h)) {
            h.you = { where: "missed", why: "sold out" };
            h.place = null;
            h.crowd = Math.max(0, h.crowd - 1);
        } else if (h.guard.queue) h.you = { where: "waiting", ahead: h.place };
        return;
    }
    if (!me) return;
    if (!me.seats.length && !mightBe(h)) {
        h.you = { where: "missed", why: "sold out" };
        return leave(h, me);
    }
    if (h.you.where === "holding" && h.guard.hold) {
        const left = h.until - h.now;
        if (left > 0) return void (h.you = { ...h.you, left });
        h.you = { where: "missed", why: "too slow" };
        return leave(h, me);
    }
    if (h.you.where === "paying" && h.now >= h.until) {
        // (with nothing held, nobody has looked whether somebody else paid first: both have now)
        const shared = me.seats.some((s) => h.sold[s] > 0);
        me.seats.forEach((s) => h.sold[s]++);
        h.you = { where: "got", seats: me.seats, shared };
        leave(h, me);
    }
}

// ---- what you do -----------------------------------------------------------------------

const you = (h: Hall) => h.inside.find((p) => p.you);
function holding(h: Hall, who: Shopper, seats: number[]) {
    who.seats = seats;
    h.you = seats.length ? { where: "holding", seats, left: h.guard.hold ? h.until - h.now : null } : { where: "choosing" };
}

function refresh(h: Hall) {
    if (h.you.where !== "outside" || h.place === null) return false;
    const chance = 1 / (1 + (h.crowd / AGAIN_S + h.inside.length) / (SERVES * 1.2));
    if (h.random() > chance) {
        h.you = { where: "outside", tries: h.you.tries + 1 };
        h.errors++;
        return false;
    }
    h.crowd--;
    enter(h, true);
    return true;
}

function choose(h: Hall, seat: number) {
    const who = you(h);
    if (!who || (h.you.where !== "choosing" && h.you.where !== "holding")) return false;
    if (who.seats.includes(seat)) {
        if (h.guard.hold) h.held[seat] = null;
        holding(h, who, who.seats.filter((s) => s !== seat));
        return true;
    }
    if (who.seats.length >= MOST || !isFree(h, seat)) return false;
    if (!who.seats.length) h.until = h.now + YOUR_HOLD_S;
    if (h.guard.hold) h.held[seat] = who.id;
    holding(h, who, [...who.seats, seat]);
    return true;
}

function pay(h: Hall) {
    const who = you(h);
    if (!who?.seats.length || h.you.where !== "holding") return;
    h.you = { where: "paying", seats: who.seats };
    h.until = h.now + PAYS_S;
}

export type Look = "free" | "held" | "sold" | "yours" | "twice";
function lookOf(h: Hall, s: number): Look {
    if (h.you.where === "got" && h.you.seats.includes(s)) return h.sold[s] > 1 ? "twice" : "yours";
    if (you(h)?.seats.includes(s)) return "yours";
    if (h.sold[s]) return h.sold[s] > 1 ? "twice" : "sold";
    return h.held[s] === null ? "free" : "held";
}

function step(h: Hall, dt: number) {
    h.now += dt;
    letIn(h, dt);
    for (const who of h.inside.filter((p) => !p.you && h.now >= p.at)) goOn(h, who);
    if (!h.guard.queue && !mightBe(h)) h.crowd = h.place === null ? 0 : 1;
    seeToYou(h);
}

export function startSale({ many, guard, random = Math.random }: { many: number; guard: Guard; random?: () => number }) {
    const place = Math.floor(random() * many);
    const h: Hall = {
        random, guard, now: 0, sold: new Array<number>(SEATS).fill(0), held: new Array<number | null>(SEATS).fill(null), inside: [], crowd: many, place, nextId: 1, owed: 0, errors: 0,
        you: guard.queue ? { where: "waiting", ahead: place } : { where: "outside", tries: 0 }, until: 0,
    };
    return {
        /** your number in the queue, as it was drawn */
        drawn: place + 1,
        many,
        guard,
        you: () => h.you,
        now: () => h.now,
        step: (dt: number) => step(h, dt),
        /** You press the site again, with no waiting room: whether it answers. */
        refresh: () => refresh(h),
        /** You press a seat: to have it, or to let it go. Whether it could be done. */
        choose: (seat: number) => choose(h, seat),
        /** So many together, picked for you. */
        chooseFor(many: number) {
            [...(you(h)?.seats ?? [])].forEach((s) => choose(h, s));
            bestTogether(h, many).forEach((s) => choose(h, s));
        },
        pay: () => pay(h),
        /** What a seat looks like from where you are. */
        seat: (s: number) => lookOf(h, s),
        counts() {
            const sold = h.sold.filter((n) => n > 0).length;
            return { sold, twice: h.sold.reduce((n, k) => n + Math.max(0, k - 1), 0), left: SEATS - sold, /* to be had just now */ free: freeSeats(h), waiting: h.crowd, inside: h.inside.length, errors: Math.round(h.errors) };
        },
        /** Nothing's left to happen: never while you're still in there, with seats to pay for. */
        over: () => !you(h) && (!mightBe(h) || (h.crowd === 0 && h.inside.length === 0)),
    };
}

export const sayRow = (seat: number) => `${"ABCDEFGHIJKLMNOPQR"[Math.floor(seat / ACROSS)]}${(seat % ACROSS) + 1}`;
