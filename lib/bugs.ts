// Bugs Miit fixed in other people's projects, small enough to run on a page
// (app/bugs), each with its fix or without it. The logic is the projects' own.

// ---- NestJS: common/services/logger.service.ts ---------------------------------------

export type Level = "log" | "error" | "warn";
type Printer = { levels: Level[]; print: (level: Level, text: string) => void };

/** Nest's static logger, as far as switching it off and on goes. */
export function makeLogger(fixed: () => boolean, print: (text: string) => void) {
    const usual: Printer = {
        levels: ["log", "error", "warn"],
        print(level, text) {
            if (this.levels.includes(level)) print(text);
        },
    };
    let instance: Printer | undefined = usual;
    return {
        override(to: Level[] | false) {
            if (!to) return void (instance = undefined);
            // (this one line is the fix)
            if (fixed()) instance ??= usual;
            if (instance) instance.levels = to;
        },
        error: (text: string) => instance?.print("error", text),
    };
}

// ---- NestJS: core/nest-factory.ts ----------------------------------------------------

export type Logged = { level: Level; text: string; to: "console" | "screen" };
type Options = { levels?: Level[]; forceConsole: boolean };

const GRAVE: Record<Level, number> = { log: 0, warn: 1, error: 2 };
/** The levels chosen, and whatever is graver than all of them. */
const isOn = (level: Level, levels: Level[]) => levels.includes(level) || GRAVE[level] >= Math.max(...levels.map((l) => GRAVE[l]));

/** Where an app's log lines go, with the options it was made with; those not asked for go nowhere. */
export function logsOf(said: [Level, string][], { levels, forceConsole }: Options, fixed: boolean): Logged[] {
    const make = (to: Logged["to"]) => ({ to, levels: ["log", "error", "warn"] as Level[] });
    let instance = make("screen");
    // (this one line is the fix)
    if (fixed && forceConsole && levels) instance = make("console");
    if (levels) instance.levels = levels;
    else if (forceConsole) instance = make("console");
    return said.filter(([level]) => isOn(level, instance.levels)).map(([level, text]) => ({ level, text, to: instance.to }));
}

// ---- mingo: operators/accumulator/max.ts, min.ts --------------------------------------

type Value = number | undefined;
const byValue = (a: Value, b: Value) => (a ?? 0) - (b ?? 0); // (sort never asks about undefined: it always goes last)
/** `$max` of a list of fields, some of which may be missing. */
export function maxOf(values: Value[], fixed: boolean): number | null {
    const items = (fixed ? values.filter((v) => v !== undefined) : [...values]).sort(byValue);
    return items[items.length - 1] ?? null;
}
export const minOf = (values: Value[]) => values.filter((v) => v !== undefined).sort(byValue)[0] ?? null;

// ---- SciPy: ndimage/_filters.py ------------------------------------------------------

export type Picture = { w: number; h: number; px: Uint8ClampedArray };
export const SIDE = 5; // the footprint's, in squares
export type Ran = { kind: "picture"; picture: Picture } | { kind: "crash" } | { kind: "nothing" } | { kind: "error"; text: string };

/** Which neighbours count: how far each is, across and down. */
const reach = (footprint: boolean[]) => footprint.flatMap((on, i) => (on ? [[(i % SIDE) - (SIDE >> 1), Math.floor(i / SIDE) - (SIDE >> 1)]] : []));

/** The darkest of the neighbours that count, for every dot (over the edge, it's mirrored). */
export function greyErosion({ w, h, px }: Picture, footprint: boolean[]): Picture {
    const near = reach(footprint);
    const out = new Uint8ClampedArray(w * h);
    const inside = (v: number, n: number) => (v < 0 ? -v - 1 : v >= n ? 2 * n - 1 - v : v);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            let least = 255;
            for (const [dx, dy] of near) least = Math.min(least, px[inside(y + dy, h) * w + inside(x + dx, w)]);
            out[y * w + x] = least;
        }
    }
    return { w, h, px: out };
}

/** What Python does when it's asked, with its footprint and a structure. */
export function runErosion(picture: Picture, footprint: boolean[], { fixed, mac }: { fixed: boolean; mac: boolean }): Ran {
    if (footprint.some(Boolean)) return { kind: "picture", picture: greyErosion(picture, footprint) };
    if (fixed) return { kind: "error", text: "ValueError: All-zero footprint is not supported." };
    return { kind: mac ? "nothing" : "crash" };
}

// ---- haystack: hooks/human_in_the_loop/user_interfaces.py -----------------------------

/** Python's json.dumps for a list of words: `ascii`, it writes only what an old typewriter could. */
export function dumps(words: string[], ascii: boolean) {
    const text = `[${words.map((w) => JSON.stringify(w)).join(", ")}]`;
    return ascii ? text.replace(/[^\x00-\x7f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`) : text;
}
export const askAbout = (name: string, words: string[], fixed: boolean) => `Modify '${name}' (current: ${dumps(words, !fixed)}): `;
