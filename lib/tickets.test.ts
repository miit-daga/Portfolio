import assert from "node:assert/strict";
import { test } from "node:test";
import { ROWS, SEATS, YOUR_HOLD_S, sayRow, startSale, type Guard, type Sale } from "./tickets";

const seeded = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const sale = (many: number, guard: Partial<Guard> = {}, seed = 7) => {
    const random = seeded(seed);
    // (its first few are all small)
    for (let i = 0; i < 5; i++) random();
    return startSale({ many, guard: { queue: true, hold: true, ...guard }, random });
};
const run = (s: Sale, seconds: number, each: () => void = () => {}) => {
    for (let t = 0; t < seconds && !s.over(); t += 0.1) {
        s.step(0.1);
        each();
    }
};
/** Runs it till you're let in, or aren't going to be. */
const tillIn = (s: Sale) => run(s, 400, () => {});

test("with a waiting room and a hold, every seat is sold once, and nobody gets an error", () => {
    for (const seed of [1, 5, 9]) {
        const s = sale(25_000, {}, seed);
        run(s, 600);
        const { sold, twice, errors } = s.counts();
        assert.deepEqual([sold, twice, errors], [SEATS, 0, 0]);
        assert.ok(s.now() > 30 && s.now() < 170, `${s.now()} s`);
    }
});

test("the queue only gets shorter, and you're let in when it's your turn", () => {
    const s = sale(300, {}, 3);
    const seen: number[] = [];
    for (let i = 0; i < 3000 && s.you().where === "waiting"; i++) {
        const y = s.you();
        if (y.where === "waiting") seen.push(y.ahead);
        s.step(0.05);
    }
    assert.equal(s.you().where, "choosing");
    assert.ok(seen.every((n, i) => i < 2 || n <= seen[i - 1]));
    assert.equal(seen[1], s.drawn - 1);
});

/** Someone who's in, with a seat at the back chosen. */
function seated(guard: Partial<Guard> = {}) {
    const s = sale(120, guard, 4);
    for (let i = 0; i < 4000 && s.you().where !== "choosing"; i++) {
        s.step(0.05);
        if (!guard.queue && guard.queue !== undefined) s.refresh();
    }
    const seat = (ROWS - 1) * 30 + 2;
    assert.equal(s.choose(seat), true);
    return { s, seat };
}

test("a seat you hold is yours to pay for, and nobody else's", () => {
    const { s, seat } = seated();
    assert.equal(s.seat(seat), "yours");
    s.pay();
    run(s, 4);
    const y = s.you();
    assert.ok(y.where === "got" && !y.shared && y.seats[0] === seat);
    assert.equal(s.seat(seat), "yours");
});

test("too slow to pay, and it's let go for someone else", () => {
    const { s, seat } = seated();
    for (let t = 0; t < YOUR_HOLD_S + 1; t += 0.1) s.step(0.1);
    assert.deepEqual(s.you(), { where: "missed", why: "too slow" });
    assert.notEqual(s.seat(seat), "yours");
});

test("no more than four, and one pressed twice is let go", () => {
    const { s, seat } = seated();
    assert.deepEqual([1, 2, 3, 4].map((i) => s.choose(seat + i)), [true, true, true, false]);
    assert.equal(s.choose(seat + 1), true);
    const y = s.you();
    assert.ok(y.where === "holding" && y.seats.length === 3);
});

test("with nothing held, the same seat is sold more than once", () => {
    const s = sale(25_000, { hold: false }, 2);
    run(s, 600);
    assert.ok(s.counts().twice > 25, `${s.counts().twice}`);
});

test("with no waiting room, most of what the site does is say no", () => {
    const s = sale(25_000, { queue: false }, 6);
    run(s, 40);
    const { errors, sold } = s.counts();
    assert.ok(errors > 200_000, `${errors} errors`);
    assert.ok(sold < SEATS * 0.6, `${sold} sold in 40 s`);
    const fair = sale(25_000, {}, 6);
    run(fair, 40);
    assert.ok(fair.counts().sold > sold * 1.4, `${fair.counts().sold} with one`);
});

test("sold out before your turn, you're told so", () => {
    const s = sale(25_000, {}, 11);
    assert.ok(s.drawn > 2000);
    tillIn(s);
    assert.deepEqual(s.you(), { where: "missed", why: "sold out" });
});

test("sold out while you're still paying, and your payment still goes through", () => {
    const random = seeded();
    let first = true; // (drawn first: your place, at the very front)
    const s = startSale({ many: 2000, guard: { queue: true, hold: false }, random: () => (first ? ((first = false), 0) : random()) });
    while (s.you().where === "waiting") s.step(0.1);
    s.chooseFor(2);
    while (s.counts().left > 0) s.step(0.1);
    assert.equal(s.over(), false);
    s.pay();
    run(s, 60);
    assert.equal(s.you().where, "got");
});

test("seats have names", () => assert.deepEqual([0, 31, SEATS - 1].map(sayRow), ["A1", "B2", "R30"]));

test("seats picked for you are together, held, and swapped for others when asked again", () => {
    const sale = startSale({ many: 1, guard: { queue: true, hold: true }, random: () => 0.4 });
    for (let i = 0; i < 20 && sale.you().where !== "choosing"; i++) sale.step(0.1);
    sale.chooseFor(2);
    const you = sale.you();
    assert.ok(you.where === "holding");
    assert.equal(you.seats.length, 2);
    assert.equal(you.seats[1] - you.seats[0], 1);
    sale.chooseFor(4);
    const more = sale.you();
    assert.ok(more.where === "holding" && more.seats.length === 4);
    assert.equal(Array.from({ length: SEATS }, (_, s) => sale.seat(s)).filter((l) => l !== "free").length, 4);
});
