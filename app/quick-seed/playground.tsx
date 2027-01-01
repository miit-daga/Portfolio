"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IconDatabase, IconDownload, IconPlayerPlayFilled } from "@tabler/icons-react";
import { trackEvent } from "@/lib/track";
import { cn } from "@/lib/utils";
import { ENGINE_VERSION } from "./engine-version";
import { EXAMPLES } from "./examples";

// Edit a schema, press Seed, watch the tables fill. The engine (Quick Seed and
// SQLite, public/quick-seed, built by scripts/build-quick-seed.mjs) is fetched
// the first time it is needed.

type Cell = string | number | null;
type Table = { name: string; columns: string[]; rows: Cell[][] };
type Result = { log: string[]; ms: number; tables: Table[]; file: Uint8Array };
type Engine = { VERSION: string; seed: (schema: unknown, wasmUrl: string) => Promise<Result> };
type Ref = { table: string; column: string };

const MAX_ROWS = 2000;
// (the version in the address, so browsers can keep these two for good: next.config.mjs)
const ENGINE = `/quick-seed/engine.js?v=${ENGINE_VERSION}`;
const WASM = `/quick-seed/sqlite.wasm?v=${ENGINE_VERSION}`;
let engine: Promise<Engine> | null = null;
const loadEngine = () => {
    engine ??= import(/* webpackIgnore: true */ ENGINE).catch((e) => {
        engine = null; // so the next press tries again
        throw e;
    });
    return engine;
};

/** Brings the engine's two files into the browser's cache, so the press needn't wait for them. (Fetched, not run: a failed run of a script is remembered, a failed fetch isn't.) */
let warmed = false;
function warmEngine() {
    const line = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (warmed || line?.saveData) return;
    warmed = true;
    for (const url of [ENGINE, WASM]) void fetch(url).then((r) => r.arrayBuffer()).catch(() => (warmed = false));
}

/** JSON.parse, saying which line. */
function parse(text: string): Record<string, { count?: unknown; fields?: Record<string, unknown> }> {
    try {
        return JSON.parse(text);
    } catch (e) {
        const message = (e as Error).message;
        // (Chrome says how far in, Firefox which line)
        const at = message.match(/position (\d+)/);
        const line = at ? text.slice(0, Number(at[1])).split("\n").length : message.match(/at line (\d+)/)?.[1];
        throw new Error(`This isn't valid JSON${line ? `: look around line ${line}` : ""}. A missing comma or quote is the usual cause.`);
    }
}

/** Which columns point at another table, from the schema. */
function refsOf(schema: ReturnType<typeof parse>) {
    const refs: Record<string, Record<string, Ref>> = {};
    for (const [table, def] of Object.entries(schema)) {
        for (const [field, value] of Object.entries(def?.fields ?? {})) {
            const target = (value as { references?: unknown } | null)?.references;
            if (typeof target !== "string") continue;
            // (a table may have a dot in its name; the package reads it from the last one)
            const dot = target.lastIndexOf(".");
            const [t, column] = [target.slice(0, dot), target.slice(dot + 1)];
            (refs[table] ??= {})[field] = { table: t, column };
        }
    }
    return refs;
}

export function Playground() {
    const [example, setExample] = useState<string>(EXAMPLES[0].id);
    const [text, setText] = useState<string>(EXAMPLES[0].schema);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [run, setRun] = useState<{ result: Result; refs: ReturnType<typeof refsOf>; id: number } | null>(null);
    // rows shown so far, over all the tables, as they stream in
    const [shown, setShown] = useState(0);
    const [tab, setTab] = useState(0);
    const [mark, setMark] = useState<{ table: string; row: number } | null>(null);
    // (as it was when the page opened; only scrolling and the rows' streaming use it, never the markup)
    const [reduce] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion)").matches);
    const out = useRef<HTMLDivElement>(null);
    const touched = useRef(false);

    // (and when the button comes into view, once the page itself has loaded)
    const press = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        let idle = 0;
        const watch = new IntersectionObserver(([e]) => {
            if (!e.isIntersecting) return;
            watch.disconnect();
            const soon = () => (idle = window.setTimeout(warmEngine, 300));
            if (document.readyState === "complete") soon();
            else window.addEventListener("load", soon, { once: true });
        });
        if (press.current) watch.observe(press.current);
        return () => {
            watch.disconnect();
            window.clearTimeout(idle);
        };
    }, []);

    const total = useMemo(() => run?.result.tables.reduce((n, t) => n + t.rows.length, 0) ?? 0, [run]);
    const done = run !== null && shown >= total;

    const seed = useCallback(async () => {
        setBusy(true);
        setError(null);
        setMark(null);
        try {
            const schema = parse(text);
            const asked = Object.values(schema ?? {}).reduce((n, t) => n + (typeof t?.count === "number" && t.count > 0 ? t.count : 0), 0);
            if (asked > MAX_ROWS) throw new Error(`That's ${asked.toLocaleString("en-US")} rows. The package has no such limit, but let's keep this page to ${MAX_ROWS.toLocaleString("en-US")}.`);
            let kit: Engine;
            try {
                kit = await loadEngine();
            } catch {
                throw new Error("Couldn't load Quick Seed. Check your connection and press Seed again.");
            }
            const result = await kit.seed(schema, WASM);
            if (!result.tables.length) throw new Error("There are no rows to make. Give a table a count above 0.");
            touched.current = false;
            setTab(0);
            setShown(0);
            setRun({ result, refs: refsOf(schema), id: Date.now() });
            trackEvent("quick_seed_run", { example });
        } catch (e) {
            setRun(null);
            setError((e as Error).message);
        } finally {
            setBusy(false);
            // on phones the result is below the editor
            if (window.innerWidth < 1024) requestAnimationFrame(() => out.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }));
        }
    }, [text, example, reduce]);

    // Rows arrive one by one, a table after another, in under three seconds
    useEffect(() => {
        if (!run) return;
        if (reduce) {
            setShown(total);
            return;
        }
        const perMs = Math.max(1 / 45, total / 2600);
        const start = performance.now();
        let raf = requestAnimationFrame(function tick(now) {
            const n = Math.min(total, Math.floor((now - start) * perMs));
            setShown(n);
            if (n < total) raf = requestAnimationFrame(tick);
        });
        return () => cancelAnimationFrame(raf);
    }, [run, total, reduce]);

    // The open tab follows the table being filled, until the visitor picks one
    const starts = useMemo(() => {
        let n = 0;
        return run?.result.tables.map((t) => (n += t.rows.length) - t.rows.length) ?? [];
    }, [run]);
    useEffect(() => {
        if (touched.current || !run || done) return;
        const filling = starts.findLastIndex((s) => shown >= s);
        if (filling >= 0) setTab(filling);
    }, [shown, starts, run, done]);

    const pick = (i: number) => {
        touched.current = true;
        setTab(i);
        setMark(null);
    };
    const follow = useCallback((ref: Ref, value: Cell) => {
        const i = run?.result.tables.findIndex((t) => t.name === ref.table) ?? -1;
        if (i < 0 || !run) return;
        const t = run.result.tables[i];
        const row = t.rows.findIndex((r) => r[t.columns.indexOf(ref.column)] === value);
        touched.current = true;
        setTab(i);
        setMark({ table: ref.table, row });
    }, [run]);
    const names = useMemo(() => (run ? namesOf(run.result.tables, run.refs) : null), [run]);
    useEffect(() => {
        if (mark) document.getElementById(`row-${mark.table}-${mark.row}`)?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
    }, [mark, tab, reduce]);

    const download = () => {
        if (!run) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([run.result.file as BlobPart], { type: "application/vnd.sqlite3" }));
        a.download = "seeded.db";
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };

    const table = run?.result.tables[tab];
    const visible = table ? Math.max(0, Math.min(table.rows.length, shown - starts[tab])) : 0;

    return (
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
            {/* the schema */}
            <section aria-label="Schema" onPointerEnter={warmEngine} onFocus={warmEngine} onTouchStart={warmEngine}>
                <div className="flex flex-wrap items-center gap-2">
                    {EXAMPLES.map((e) => (
                        <button
                            key={e.id}
                            type="button"
                            aria-pressed={example === e.id}
                            onClick={() => {
                                setExample(e.id);
                                setText(e.schema);
                                setError(null);
                            }}
                            className={cn("min-h-9 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300", example === e.id ? "border-teal-300/70 bg-teal-300/15 text-white" : "border-white/15 text-neutral-300 hover:border-white/40 hover:text-white")}
                        >
                            {e.label}
                        </button>
                    ))}
                </div>
                <label htmlFor="schema" className="sr-only">Schema, as JSON</label>
                <textarea
                    id="schema"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                            e.preventDefault();
                            if (!busy) void seed();
                        }
                    }}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    wrap="off"
                    className="mt-3 h-[22rem] w-full resize-y rounded-xl border border-white/15 bg-black/50 p-4 font-mono text-base leading-relaxed text-neutral-100 [color-scheme:dark] focus:border-teal-300/60 focus:outline-none focus:ring-1 focus:ring-teal-300/60 sm:text-[13px] lg:h-[27rem]"
                />
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <button ref={press} type="button" onClick={seed} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-300 px-6 text-base font-semibold text-neutral-950 transition-colors hover:bg-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60">
                        <IconPlayerPlayFilled className="h-4 w-4" aria-hidden />
                        {busy ? "Seeding…" : "Seed the database"}
                    </button>
                    <span className="hidden text-sm text-neutral-400 sm:inline">or Ctrl / ⌘ + Enter</span>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-neutral-400">
                    Try changing a count, or a field to any{" "}
                    <a href="https://fakerjs.dev/api/" target="_blank" rel="noopener noreferrer" className="text-neutral-200 underline decoration-white/30 underline-offset-4 hover:decoration-teal-300">Faker method</a>, such as <code className="font-mono text-neutral-200">phone.number</code> or <code className="font-mono text-neutral-200">company.name</code>.
                </p>
            </section>

            {/* what came out */}
            <section ref={out} aria-label="Result" className="scroll-mt-4">
                {error ? (
                    <div role="alert" className="rounded-xl border border-rose-400/40 bg-rose-950/20 p-5">
                        <p className="font-display text-lg font-bold text-white">Nothing was seeded</p>
                        <p className="mt-2 whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-rose-100 [overflow-wrap:anywhere]">{error}</p>
                        {error.startsWith("Invalid schema") && <p className="mt-3 text-sm text-neutral-300">Quick Seed checks the whole schema first and lists every problem at once, so a mistake never leaves a half-filled database.</p>}
                    </div>
                ) : !run || !table ? (
                    <div className="flex min-h-[16rem] flex-col items-center justify-center rounded-xl border border-dashed border-white/15 p-8 text-center lg:min-h-[30rem]">
                        <IconDatabase className="h-9 w-9 text-neutral-500" stroke={1.5} aria-hidden />
                        <p className="mt-3 text-base text-neutral-200">An empty database</p>
                        <p className="mt-1 max-w-xs text-sm text-neutral-400">Press Seed and its tables will fill here, parents before children.</p>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-white/15 bg-black/40">
                        <p aria-live="polite" className="border-b border-white/10 px-4 py-3 text-sm text-neutral-200">
                            {done ? (
                                <>
                                    <span className="font-semibold text-white">{total} rows in {run.result.tables.length} {run.result.tables.length === 1 ? "table" : "tables"}</span>, seeded in {run.result.ms < 10 ? run.result.ms.toFixed(1) : Math.round(run.result.ms)} ms. The rest was for show.
                                </>
                            ) : (
                                <>Filling <span className="font-semibold text-white">{run.result.tables[tab].name}</span></>
                            )}
                            <span className="mt-0.5 block font-mono text-xs text-neutral-400">{run.result.log[0]}</span>
                        </p>
                        <div role="tablist" aria-label="Tables" className="flex gap-1 overflow-x-auto border-b border-white/10 px-2 pt-2">
                            {run.result.tables.map((t, i) => {
                                const n = Math.max(0, Math.min(t.rows.length, shown - starts[i]));
                                return (
                                    <button key={t.name} type="button" role="tab" id={`tab-${i}`} aria-selected={tab === i} aria-controls="rows" onClick={() => pick(i)} className={cn("whitespace-nowrap rounded-t-lg border-b-2 px-3 pb-2 pt-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-300", tab === i ? "border-teal-300 text-white" : "border-transparent text-neutral-400 hover:text-neutral-100")}>
                                        {t.name} <span className="tabular-nums text-neutral-400">{n}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <div id="rows" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0} className="h-[24rem] overflow-auto [color-scheme:dark] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-teal-300 lg:h-[27rem]">
                            <table className="w-full border-collapse text-left text-[13px]">
                                <thead className="sticky top-0 z-10 bg-[#0d0f15]">
                                    <tr>
                                        {table.columns.map((c) => (
                                            <th key={c} scope="col" className="whitespace-nowrap border-b border-white/10 px-3 py-2 font-medium text-neutral-300">{c}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {table.rows.slice(0, visible).map((r, i) => (
                                        <Row key={`${run.id}-${table.name}-${i}`} table={table} cells={r} at={i} marked={mark?.table === table.name && mark.row === i} refs={run.refs[table.name]} names={names!} follow={follow} />
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-3">
                            <p className="text-sm text-neutral-400">{Object.keys(run.refs).length ? "The underlined ids are real links: press one to see its row." : "Add a reference between two tables to see them linked."}</p>
                            <button type="button" onClick={download} disabled={!done} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-medium text-white transition-colors hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 disabled:opacity-40">
                                <IconDownload className="h-4 w-4" aria-hidden />
                                Download the database
                            </button>
                        </div>
                    </div>
                )}
                <p className="mt-4 text-sm leading-relaxed text-neutral-400">
                    In a project: <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[13px] text-neutral-100">npm i -D @miit-daga/quick-seed</code>, then point it at PostgreSQL, MySQL, SQLite, Prisma or Drizzle.
                </p>
            </section>
        </div>
    );
}

type RowProps = { table: Table; cells: Cell[]; at: number; marked: boolean; refs: Record<string, Ref> | undefined; names: Names; follow: (ref: Ref, value: Cell) => void };
/** One row. (Memoised: as rows stream in, those already there needn't be gone over again.) */
const Row = memo(function Row({ table, cells, at, marked, refs, names, follow }: RowProps) {
    return (
        <tr id={`row-${table.name}-${at}`} className={cn("border-b border-white/[0.06] transition-colors duration-500", marked ? "bg-teal-300/20" : "hover:bg-white/[0.04]")}>
            {cells.map((value, k) => {
                const ref = refs?.[table.columns[k]];
                const name = ref && names.get(ref)?.get(value);
                return (
                    <td key={k} className="max-w-[17rem] truncate px-3 py-2 text-neutral-200" title={value === null ? "null" : String(value)}>
                        {ref ? (
                            <button type="button" onClick={() => follow(ref, value)} aria-label={`${ref.table} ${value}${name ? `, ${name}` : ""}: show it`} className="rounded-sm text-teal-200 underline decoration-teal-300/40 underline-offset-4 hover:decoration-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">
                                {String(value)}
                                {name && <span className="ml-1.5 text-neutral-400">{name}</span>}
                            </button>
                        ) : value === null ? (
                            <span className="text-neutral-500">null</span>
                        ) : (
                            String(value)
                        )}
                    </td>
                );
            })}
        </tr>
    );
});

type Names = Map<Ref, Map<Cell, string | null>>;
/** Each referenced row in words: its first text column (a name, a title). Looked up once for each link, not at every cell. */
function namesOf(tables: Table[], refs: ReturnType<typeof refsOf>): Names {
    const all: Names = new Map();
    for (const ref of Object.values(refs).flatMap((of) => Object.values(of))) {
        const t = tables.find((x) => x.name === ref.table);
        const by = new Map<Cell, string | null>();
        const key = t?.columns.indexOf(ref.column) ?? -1;
        for (const row of t?.rows ?? []) {
            if (by.has(row[key])) continue; // (the first with it, as a search would find)
            const label = row.find((v, i) => typeof v === "string" && t!.columns[i] !== ref.column);
            by.set(row[key], typeof label === "string" ? (label.length > 26 ? `${label.slice(0, 25).trimEnd()}…` : label) : null);
        }
        all.set(ref, by);
    }
    return all;
}
