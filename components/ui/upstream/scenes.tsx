import type { ComponentType, ReactNode } from "react";
import { IconCheck, IconMessageCircle, IconX } from "@tabler/icons-react";
import { askAbout, dumps, logsOf, makeLogger, maxOf, runErosion } from "@/lib/bugs";
import { add, afterSaving, freshCounter, setTo, toSend } from "@/lib/counter";
import { isUseless, sayUseless } from "@/lib/fallbacks";
import { cn } from "@/lib/utils";

// Each bug, happening: how it ends without Miit's fix, and with it. The logic is the
// projects' own, as on /bugs. What's here is the end of it, whole without any motion; how it
// gets there is acts.ts, which knows the parts by their data- names.

type SceneProps = { merged: boolean };
export type Scene = { project: string; pr: number; /** What's to be seen, before and after. */ says: [before: string, after: string]; Show: ComponentType<SceneProps> };

const CODE = "font-mono text-[12px] leading-relaxed sm:text-[15px]";

// ---- typescript-eslint: an editor, and what the linter makes of what's in it ----------

const linesOf = (found: boolean): ReactNode[] => [
    <><i>function</i> greet(user: User) {"{"}</>,
    <>{"  "}<i>const</i> nick = user.nickname <span data-useless className={found ? "underline decoration-amber-300 decoration-wavy underline-offset-4" : ""}>?? undefined</span>;</>,
    <>{"  "}<i>const</i> name = nick || <b>&quot;friend&quot;</b>;</>,
    <>{"  "}<i>return</i> <b>{"`Hello, ${name}!`"}</b>;</>,
    <>{"}"}</>,
];
function Linter({ merged }: SceneProps) {
    const found = merged && isUseless("string | undefined", "??", "undefined");
    return (
        <div className="flex h-full flex-col bg-[#0b0e14]">
            <p className="border-b border-white/10 px-4 py-2 font-mono text-xs text-neutral-400 sm:px-6">greet.ts</p>
            <div className="relative flex-1 overflow-hidden px-4 py-4 sm:px-6">
                <div data-scan aria-hidden className="absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-transparent to-[rgba(165,180,252,0.28)] opacity-0" />
                <pre className={cn(CODE, "whitespace-pre-wrap text-neutral-200 [&_b]:font-normal [&_b]:text-amber-200 [&_i]:not-italic [&_i]:text-violet-300")}>
                    {linesOf(found).map((line, n) => <span key={n} data-row className="block">{line}</span>)}
                </pre>
                {found && <p data-message className="mt-3 max-w-xl rounded-lg border border-amber-300/40 bg-[#1d1a0e] px-3.5 py-2.5 text-[13px] leading-snug text-amber-100 sm:text-sm">{sayUseless("??", "undefined")}</p>}
            </div>
            <p data-status className={cn("px-4 py-2 font-mono text-xs sm:px-6", found ? "bg-amber-300 text-neutral-950" : "bg-white/5 text-neutral-300")}>{found ? "1 problem" : "0 problems"}</p>
        </div>
    );
}

// ---- Mongoose: what your screen says, and what's stored -------------------------------

const [STORED, COUNTED, BOX] = [10, 3, 2];
function Stock({ merged }: SceneProps) {
    const doc = add(setTo(freshCounter(STORED), COUNTED), BOX, merged);
    const stored = afterSaving(STORED, toSend(doc));
    const right = stored === doc.shows;
    return (
        <div className="flex h-full flex-col justify-between bg-[#14100b] p-4 sm:p-6">
            <ol className="grid gap-1.5 sm:grid-cols-3 sm:gap-3">
                {[["You count the shelf", `doc.n = ${COUNTED}`], [`${BOX} more come in`, `doc.$inc('n', ${BOX})`], ["You save", "await doc.save()"]].map(([what, code]) => (
                    <li key={code} data-step className="flex items-baseline justify-between gap-2 rounded-lg bg-white/5 px-3 py-1.5 sm:block sm:py-2.5"><span className="text-[13px] text-neutral-200 sm:text-sm">{what}</span><code className="whitespace-nowrap font-mono text-xs text-orange-200 sm:mt-0.5 sm:block sm:text-[13px]">{code}</code></li>
                ))}
            </ol>
            <div className="relative grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/5 px-4 py-3"><p className="whitespace-nowrap text-[13px] text-neutral-300 sm:text-sm">Your screen</p><p data-screen className="font-display text-6xl font-bold tabular-nums tracking-tight text-white sm:text-8xl">{doc.shows}</p></div>
                <div data-db className={cn("rounded-xl px-4 py-3", right ? "bg-emerald-400/15" : "bg-rose-500/25")}><p className="whitespace-nowrap text-[13px] text-neutral-300 sm:text-sm">The database</p><p data-stored className={cn("font-display text-6xl font-bold tabular-nums tracking-tight sm:text-8xl", right ? "text-emerald-300" : "text-rose-300")}>{stored}</p></div>
                <span aria-hidden data-packet className="absolute left-[34%] top-1/2 rounded-full bg-orange-300 px-3 py-1 font-mono text-xs font-semibold text-neutral-950 opacity-0">{right ? `set ${doc.shows}` : `add ${BOX}`}</span>
            </div>
        </div>
    );
}

// ---- NestJS: payments that fail, and the log that should say why ----------------------

const WHY = ["The bank didn't answer in time", "The access key ran out last night", "Can't reach payments.internal"];
const AMOUNTS = ["₹1,499", "₹860", "₹2,250"];
function logOf(merged: boolean) {
    const out: string[] = [];
    const logger = makeLogger(() => merged, (t) => out.push(t));
    logger.override(false);
    logger.override(["error"]);
    WHY.forEach((w) => logger.error(w));
    return out;
}
function Shop({ merged }: SceneProps) {
    const lines = logOf(merged);
    return (
        <div className="grid h-full grid-rows-[auto_1fr] sm:grid-cols-[14rem_1fr] sm:grid-rows-1">
            <div className="bg-[#f3efe8] p-4 text-neutral-900 sm:p-6">
                <p className="text-sm text-neutral-600">Payments today</p>
                <ul className="mt-1.5 flex gap-4 sm:mt-5 sm:block sm:space-y-7">
                    {AMOUNTS.map((a) => <li key={a} data-pay className="sm:flex sm:items-center sm:justify-between"><span className="block font-display text-base font-bold tabular-nums sm:text-[1.7rem]">{a}</span><span className="flex items-center gap-0.5 text-[13px] font-semibold text-rose-700"><IconX className="h-3.5 w-3.5" stroke={3} aria-hidden />Failed</span></li>)}
                </ul>
            </div>
            <div className="bg-[#0a0c10] p-4 font-mono text-[12px] leading-relaxed sm:p-6 sm:text-[15px]">
                <p className="text-neutral-400">{"// switched off, then asked for errors"}<br />app.useLogger([&apos;error&apos;])</p>
                <ul className="mt-3 space-y-1.5 sm:mt-6 sm:space-y-4">{lines.map((l) => <li key={l} data-log className="text-rose-100"><span className="font-semibold text-rose-400">ERROR</span> {l}</li>)}</ul>
                {!lines.length && <p data-silence className="mt-3 font-sans text-base text-neutral-300 sm:mt-6 sm:text-lg">Three have failed, and there&apos;s nothing here.</p>}
            </div>
        </div>
    );
}

// ---- NestJS again: a test that listens on the console, and an error that goes by it ----

const REFUSED = "The card was refused";
function Heard({ merged }: SceneProps) {
    const [line] = logsOf([["log", "One lamp, brass"], ["error", REFUSED]], { levels: ["error"], forceConsole: true }, merged);
    const heard = line.to === "console";
    return (
        <div className="flex h-full flex-col justify-between gap-3 bg-[#0a0c10] p-4 sm:p-6">
            <p className="font-mono text-[12px] leading-relaxed text-neutral-400 sm:text-sm">{"NestFactory.create(Shop, { logger: ['error'], forceConsole: true })"}</p>
            <div className="grid flex-1 gap-3 sm:grid-cols-2">
                {([["The console, where the test listens", heard], ["Straight to the screen", !heard]] as const).map(([where, here]) => (
                    <div key={where} className="rounded-xl bg-white/5 px-4 py-3">
                        <p className="text-[13px] text-neutral-300 sm:text-sm">{where}</p>
                        {here && <p data-line className="mt-2 font-mono text-[13px] text-rose-100 sm:mt-4 sm:text-[15px]"><span className="font-semibold text-rose-400">ERROR</span> {line.text}</p>}
                    </div>
                ))}
            </div>
            <p data-verdict className={cn("flex items-center gap-2 rounded-xl px-4 py-3 text-[15px] font-semibold sm:text-lg", heard ? "bg-emerald-400/15 text-emerald-200" : "bg-rose-500/25 text-rose-100")}>{heard ? <><IconCheck className="h-5 w-5 shrink-0" stroke={3} aria-hidden />Test passed</> : <><IconX className="h-5 w-5 shrink-0" stroke={3} aria-hidden />Test failed: no error was logged</>}</p>
        </div>
    );
}

// ---- SciPy: a filter with nothing to look at ------------------------------------------

const NOTHING = { picture: { w: 1, h: 1, px: new Uint8ClampedArray(1) }, footprint: [false] };
function Filter({ merged }: SceneProps) {
    const ran = runErosion(NOTHING.picture, NOTHING.footprint, { fixed: merged, mac: false });
    return (
        <div className="grid h-full grid-rows-[1fr_auto] bg-[#0a0d12] sm:grid-cols-[minmax(0,17rem)_1fr] sm:grid-rows-1">
            <div className="relative overflow-hidden bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img data-photo src="/bugs/raccoon.webp" alt="" loading="lazy" className={cn("absolute inset-0 h-full w-full object-cover", !merged && "opacity-0")} />
                <span aria-hidden data-pass className="absolute inset-x-0 top-0 h-1 bg-sky-300 opacity-0 shadow-[0_0_24px_8px_rgba(125,190,255,0.6)]" />
                {!merged && <p data-dead className="absolute inset-0 grid place-items-center text-sm text-neutral-300">Python has quit</p>}
            </div>
            <div className={cn(CODE, "p-4 [overflow-wrap:anywhere] sm:p-6")}>
                <p className="text-neutral-200"><span className="text-sky-300">&gt;&gt;&gt;</span> grey_erosion(photo, footprint=empty, structure=s)</p>
                <p data-out className={cn("mt-2", ran.kind === "error" ? "text-emerald-200" : "text-rose-300")}>{ran.kind === "error" ? ran.text : "Segmentation fault (core dumped)"}</p>
                {ran.kind === "error" && <p data-out className="mt-2 text-sky-300">&gt;&gt;&gt; <span className="inline-block h-4 w-2 translate-y-0.5 bg-sky-300" /></p>}
            </div>
        </div>
    );
}

// ---- haystack: a question nobody can read ---------------------------------------------

function Trip({ merged }: SceneProps) {
    return (
        <div className="flex h-full flex-col justify-center gap-4 bg-[#0b1411] p-4 sm:p-8">
            <p data-ask className="flex items-center gap-2 text-[15px] text-neutral-200 sm:text-base"><IconMessageCircle className="h-5 w-5 text-emerald-300" aria-hidden />The assistant is about to book two flights. It asks you first:</p>
            <p data-question dir="ltr" className={cn("rounded-2xl rounded-tl-sm border px-4 py-4 font-mono leading-relaxed [overflow-wrap:anywhere] sm:px-6 sm:py-5", merged ? "border-emerald-300/40 bg-emerald-300/10 text-xl text-white sm:text-3xl" : "border-white/10 bg-white/5 text-sm text-rose-100 sm:text-lg")}><bdi data-words>{askAbout("cities", ["東京", "दिल्ली"], merged)}</bdi></p>
            <p data-answer className="text-[15px] text-neutral-300 sm:text-base">{merged ? "Tokyo and Delhi, each in its own script." : "Would you say yes to that?"}</p>
        </div>
    );
}

// ---- haystack again: one agent's answer to another ------------------------------------

function Agents({ merged }: SceneProps) {
    const answer = `{"city": ${dumps(["東京"], !merged).slice(1, -1)}}`;
    return (
        <div className="flex h-full flex-col justify-center gap-4 bg-[#0b1411] p-4 sm:p-8">
            <p data-ask className="self-start rounded-2xl rounded-tl-sm bg-white/10 px-4 py-2.5 text-[15px] text-neutral-100 sm:text-lg"><span className="block text-xs text-neutral-400">One agent asks</span>Which city should they see first?</p>
            <div data-question className={cn("max-w-full self-end rounded-2xl rounded-tr-sm border px-4 py-3 sm:px-6 sm:py-4", merged ? "border-emerald-300/40 bg-emerald-300/10" : "border-white/10 bg-white/5")}><p className="text-xs text-neutral-400">The other answers</p><p dir="ltr" className={cn("mt-1 font-mono text-lg [overflow-wrap:anywhere] sm:text-3xl", merged ? "text-white" : "text-rose-100")}><span data-words>{answer}</span></p></div>
            <p data-answer className="text-[15px] text-neutral-300 sm:text-base">{merged ? "Tokyo, just as it was written." : "It said Tokyo, in Japanese. It didn't arrive that way."}</p>
        </div>
    );
}

// ---- mingo: the highest of three prices, one of them missing --------------------------

const SHOPS: [string, number | undefined][] = [["Lakeside", 1499], ["Old Town", undefined], ["Station", 1799]];
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
function Prices({ merged }: SceneProps) {
    const highest = maxOf(SHOPS.map(([, p]) => p), merged);
    return (
        <div className="flex h-full flex-col justify-between bg-[#0e120a] p-4 sm:p-6">
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
                {SHOPS.map(([name, price]) => (
                    <div key={name} className="relative">
                        <div data-tag={price ?? "none"} className={cn("rounded-xl border px-2.5 py-3 sm:px-5 sm:py-4", price ? "border-transparent bg-[#f6f3ee] text-neutral-900" : "border-dashed border-white/30 text-neutral-400")}><p className="whitespace-nowrap text-xs sm:text-sm">{name}</p><p className="whitespace-nowrap font-display text-sm font-bold tabular-nums sm:text-2xl">{price ? rupees(price) : "No price"}</p></div>
                        {!price && <div aria-hidden data-falls className="absolute inset-0 rounded-xl bg-[#f6f3ee] px-2.5 py-3 text-neutral-900 opacity-0 sm:px-5 sm:py-4"><p className="whitespace-nowrap text-xs sm:text-sm">{name}</p><p className="font-display text-sm font-bold sm:text-2xl">₹1,250</p></div>}
                    </div>
                ))}
            </div>
            <div>
                <p className="font-mono text-xs text-neutral-400 sm:text-[13px]">{"{ $max: ['$lakeside', '$oldTown', '$station'] }"}</p>
                <div data-highest className={cn("mt-2.5 rounded-xl px-4 py-3", highest === null ? "bg-rose-500/25" : "bg-emerald-400/15")}><p className="text-sm text-neutral-300">The highest price</p><p data-value className={cn("font-display text-5xl font-bold tabular-nums tracking-tight sm:text-7xl", highest === null ? "text-rose-300" : "text-emerald-300")}>{highest === null ? "null" : rupees(highest)}</p></div>
            </div>
        </div>
    );
}

export const SCENES: Scene[] = [
    { project: "typescript-eslint", pr: 13419, says: ["Part of this code does nothing. Nobody says so.", "Now the linter points right at it."], Show: Linter },
    { project: "Mongoose", pr: 16973, says: ["Count 3, add 2, save. The database gets 12.", "Now the database gets 5 as well."], Show: Stock },
    { project: "NestJS", pr: 19014, says: ["Payments fail, and the log says nothing.", "Now it says what's wrong."], Show: Shop },
    { project: "NestJS", pr: 19103, says: ["There's an error, and the test never hears it.", "Now the test hears it."], Show: Heard },
    { project: "SciPy", pr: 27357, says: ["One empty setting takes Python down with it.", "Now it says what's wrong, and carries on."], Show: Filter },
    { project: "haystack", pr: 14311, says: ["You have to approve this. What does it say?", "Now you can read what you're agreeing to."], Show: Trip },
    { project: "haystack", pr: 14279, says: ["One AI answers another, and this arrives.", "Now it arrives as it was written."], Show: Agents },
    { project: "mingo", pr: 669, says: ["One shop has no price, and the highest is lost.", "Now the missing one is passed over."], Show: Prices },
];
