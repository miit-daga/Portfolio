// How soon a password would be guessed (app/password). Guessers don't try everything in
// turn: they go by what people do, which is a word from the list, a year, 123, a capital in
// front and a ! at the end. So the password is taken apart into the pieces that would be
// guessed soonest, much as Dropbox's zxcvbn does it. It never leaves the page.

export type Part = { text: string; guesses: number; /** what it is, to someone guessing */ says: string; /** nothing to go by: only trying them all */ plain?: boolean };
export type Ranks = Map<string, number>;
/** Every word on the list by its place, and those that make good passphrases, which are starred. */
export function readList(text: string): { ranks: Ranks; good: string[] } {
    const all = text.split("\n");
    return { ranks: new Map(all.map((w, i) => [w.replace("*", ""), i + 1])), good: all.filter((w) => w.endsWith("*")).map((w) => w.slice(0, -1)) };
}

const whole = new Intl.NumberFormat("en-US");
const LEET: Record<string, string> = { "4": "a", "@": "a", "3": "e", "0": "o", $: "s", "5": "s", "7": "t", "8": "b", "9": "g" };
const KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1qaz2wsx3edc4rfv5tgb6yhn7ujm", "qazwsxedcrfvtgbyhnujm", "1234567890"];
const YEARS = 120;

const flip = (s: string) => [...s].reverse().join("");
/** How many ways there are to put its capitals. */
function casing(s: string) {
    const big = [...s].filter((c) => c >= "A" && c <= "Z").length;
    if (!big) return 1;
    const letters = [...s].filter((c) => /[a-z]/i.test(c)).length;
    return big === letters || (big === 1 && /^[A-Z]/.test(s)) ? 2 : 2 ** Math.min(big + 1, letters);
}
/** The word it was, if some letters have been swapped for look-alikes; and how many. */
function unswapped(s: string) {
    const swaps = [...s].filter((c) => c in LEET || c === "1" || c === "!").length;
    if (!swaps || swaps > s.length / 2) return [];
    const plain = [...s].map((c) => LEET[c] ?? c).join("");
    return [plain.replace(/[1!]/g, "i"), plain.replace(/[1!]/g, "l")].map((word) => ({ word, swaps }));
}

function asWord(text: string, ranks: Ranks): Part | null {
    if (text.length < 3) return null;
    const low = text.toLowerCase();
    const tries = [{ word: low, times: 1, how: "" }, { word: flip(low), times: 2, how: ", backwards" }, ...unswapped(low).map(({ word, swaps }) => ({ word, times: 2 ** swaps, how: ", with look-alikes" }))];
    const found = tries.flatMap(({ word, times, how }) => {
        const rank = ranks.get(word);
        return rank ? [{ text, guesses: rank * times * casing(text), says: `no. ${whole.format(rank)} on the list${how}` }] : [];
    });
    return found.sort((a, b) => a.guesses - b.guesses)[0] ?? null;
}
function asRun(text: string): Part | null {
    if (text.length < 3) return null;
    const step = text.charCodeAt(1) - text.charCodeAt(0);
    const even = Math.abs(step) === 1 && [...text].every((_, i) => !i || text.charCodeAt(i) - text.charCodeAt(i - 1) === step);
    if (even) return { text, guesses: (/^[aA019]/.test(text) ? 4 : 26) * text.length * (step < 0 ? 2 : 1), says: "one after another" };
    const low = text.toLowerCase();
    return KEYS.some((k) => k.includes(low) || flip(k).includes(low)) ? { text, guesses: 50 * text.length * casing(text), says: "along the keyboard" } : null;
}
function asYear(text: string): Part | null {
    if (/^(19\d\d|20[0-3]\d)$/.test(text)) return { text, guesses: YEARS, says: "a year" };
    const [a, b, c] = text.match(/^(\d{1,2})[-/.]?(\d{1,2})[-/.]?((?:19|20)?\d\d)$/)?.slice(1).map(Number) ?? [];
    // (the day or the month may come first)
    const [month, day] = [Math.min(a, b), Math.max(a, b)];
    const isDay = month > 0 && month <= 12 && day <= 31;
    return isDay && c !== undefined && text.length >= 6 ? { text, guesses: 365 * YEARS * (/\D/.test(text) ? 4 : 1), says: "a date" } : null;
}
function asRepeat(text: string, plain: (t: string) => number): Part | null {
    const unit = text.match(/^(.+?)\1+$/)?.[1];
    if (!unit || text.length < 3) return null;
    return { text, guesses: plain(unit) * (text.length / unit.length), says: unit.length === 1 ? "the same key again" : "said again" };
}

const KINDS: [what: RegExp, many: number, name: string][] = [[/[a-z]/, 26, "letters"], [/[A-Z]/, 26, "capitals"], [/\d/, 10, "digits"], [/[^a-zA-Z0-9]/, 33, "signs"]];
/** Nothing for it but to try them all. */
function asAny(text: string): Part {
    const kinds = KINDS.filter(([what]) => what.test(text));
    const names = kinds.length === 1 ? kinds[0][2] : "a mixture";
    return { text, guesses: kinds.reduce((n, [, many]) => n + many, 0) ** text.length, says: text.length === 1 ? `one of ${kinds[0][1]} ${kinds[0][2]}` : `${names}, tried one by one`, plain: true };
}
/** For showing: pieces side by side with nothing to go by are one. */
export const joined = (parts: Part[]) =>
    parts.reduce<Part[]>((all, p) => {
        const last = all[all.length - 1];
        if (!last?.plain || !p.plain) return [...all, p];
        return [...all.slice(0, -1), asAny(last.text + p.text)];
    }, []);

const LONGEST = 72; // a password past this is only looked at so far
const MOST_PARTS = 9;
const JOIN = 1000; // guesses spent on finding out it's made of so many parts
type Apart = { parts: Part[]; guesses: number };
/** In how many orders its pieces could come: those of a kind are told apart already, by what they are. */
function orders(parts: Part[]) {
    const kinds = new Map<string, number>();
    let ways = 1;
    parts.forEach((p, i) => {
        const kind = p.says.startsWith("no. ") ? "word" : p.says;
        const n = (kinds.get(kind) ?? 0) + 1;
        kinds.set(kind, n);
        ways *= (i + 1) / n;
    });
    return ways;
}

const BETWEEN = [" ", "-", "_", ".", ","]; // what's put between words, the usual first
/** Several words with the same sign between them: it's guessed once for all of them. */
function asPhrase(all: string, ranks: Ranks): Apart | null {
    const sign = BETWEEN.find((b) => all.split(b).length >= 3);
    const words = sign ? all.split(sign) : [];
    if (!sign || words.some((w) => !w)) return null;
    const each = words.map((w) => takeOne(w, ranks));
    const [gap, times] = [{ text: sign, guesses: 1, says: "expected here" }, BETWEEN.indexOf(sign) + 1];
    return { parts: each.flatMap((e, i) => (i ? [gap, ...e.parts] : e.parts)), guesses: each.reduce((n, e) => n * e.guesses, times) };
}
/** The way of taking it apart that's guessed soonest. */
export function takeApart(password: string, ranks: Ranks): Apart {
    const all = [...password].slice(0, LONGEST).join("");
    const [one, phrase] = [takeOne(all, ranks), asPhrase(all, ranks)];
    return phrase && phrase.guesses < one.guesses ? phrase : one;
}
function takeOne(all: string, ranks: Ranks): Apart {
    const n = all.length;
    if (!n) return { parts: [], guesses: 0 };
    const rough = (t: string): number => Math.min(asAny(t).guesses, asWord(t, ranks)?.guesses ?? Infinity);
    const partOf = (text: string) => [asAny(text), asWord(text, ranks), asRun(text), asYear(text), asRepeat(text, rough)].reduce<Part>((best, p) => (p && p.guesses < best.guesses ? p : best), asAny(text));
    // best[end][k]: the first `end` letters in k parts, by what its parts come to multiplied
    const best: ({ product: number; parts: Part[] } | undefined)[][] = Array.from({ length: n + 1 }, () => []);
    best[0][0] = { product: 1, parts: [] };
    for (let end = 1; end <= n; end++) {
        for (let from = 0; from < end; from++) {
            const part = partOf(all.slice(from, end));
            best[from].forEach((b, k) => {
                if (!b || k >= MOST_PARTS) return;
                const product = b.product * part.guesses;
                if (product < (best[end][k + 1]?.product ?? Infinity)) best[end][k + 1] = { product, parts: [...b.parts, part] };
            });
        }
    }
    return best[n].reduce<Apart>(
        (least, b, k) => {
            const guesses = b ? b.product * orders(b.parts) + JOIN ** (k - 1) : Infinity;
            return b && guesses < least.guesses ? { parts: b.parts, guesses } : least;
        },
        { parts: [], guesses: Infinity },
    );
}

// ---- how fast ----------------------------------------------------------------------------

/** Guesses a second: from a login page that lets ten a minute through; and with a stolen list and one good graphics card (hashcat on an RTX 4090), where the site kept it well (bcrypt, cost 10), or badly (MD5). */
export const SPEEDS = { login: 10 / 60, well: 184_000 / 32, badly: 164.1e9 } as const;

const UNITS: [seconds: number, one: string, more: string][] = [[31_557_600, "year", "years"], [86_400, "day", "days"], [3600, "hour", "hours"], [60, "minute", "minutes"], [1, "second", "seconds"]];
const UNIVERSE_S = 13.8e9 * 31_557_600;
function count(n: number) {
    if (n >= 1e9) return `${whole.format(Math.round(n / 1e8) / 10)} billion`;
    if (n >= 1e6) return `${whole.format(Math.round(n / 1e5) / 10)} million`;
    return whole.format(n < 100 ? Math.round(n) : Math.round(n / 10 ** (Math.floor(Math.log10(n)) - 1)) * 10 ** (Math.floor(Math.log10(n)) - 1));
}
export function sayLasts(seconds: number) {
    if (seconds < 0.001) return "no time at all";
    if (seconds < 1) return "under a second";
    if (seconds > UNIVERSE_S) return "longer than there's been a universe";
    const [by, one, more] = UNITS.find(([s]) => seconds >= s * 0.95) ?? UNITS[UNITS.length - 1];
    const n = Math.max(1, seconds / by);
    return Math.round(n) === 1 ? `a${one === "hour" ? "n" : ""} ${one}` : `${count(n)} ${more}`;
}
export const sayGuesses = (n: number) => (n >= 1e12 ? `about 10 to the ${Math.round(Math.log10(n))}` : count(Math.max(1, n)));

/** Words picked by chance, and by nothing else: `dice` gives a whole number under what it's given. */
export const pickWords = (good: string[], many: number, dice: (under: number) => number) => Array.from({ length: many }, () => good[dice(good.length)]);
