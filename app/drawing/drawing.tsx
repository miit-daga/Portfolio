"use client";
import { useEffect, useRef, useState } from "react";
import { SHORTEST, lengthOf, monthOf, type Line, type Point, type Sheet } from "@/lib/drawing";
import { useEntrance } from "@/lib/motion";
import { Inks, MAIN, OTHER, Said, TakeOut } from "./controls";
import { Gallery } from "./gallery";
import { Paper } from "./paper";
import type { SheetHand } from "./sheet";
import { drawn, useDrawing, type Drawn } from "./use-drawing";

// One picture, drawn by everyone: this month's sheet on the wall, a line from each
// visitor a day, and the months before it, framed.

const NONE: Point[] = [];
type Doing = "looking" | "drawing" | "drawn" | "adding";

/** Taking the pen, drawing the line, and adding it or drawing it again. */
function useLine(add: (d: Drawn, ink: number) => Promise<string | null>) {
    const [doing, setDoing] = useState<Doing>("looking");
    const [line, setLine] = useState<Drawn | null>(null);
    const [ink, setInk] = useState(0);
    const [left, setLeft] = useState(1);
    const [note, setNote] = useState("");
    const take = () => {
        setDoing("drawing");
        setLine(null);
        setLeft(1);
        setNote("");
    };
    const lift = (pts: Point[]) => {
        if (lengthOf(pts) < SHORTEST) {
            take();
            return setNote("That was only a dot. Press, and keep going.");
        }
        setLine(drawn(pts));
        setNote("");
        setDoing("drawn");
    };
    const giveUp = () => {
        take();
        setDoing("looking");
    };
    const keep = async () => {
        if (!line) return;
        setDoing("adding");
        const wrong = await add(line, ink);
        setNote(wrong ?? "It's in, for good. Come back tomorrow for another.");
        setDoing(wrong ? "drawn" : "looking");
        if (!wrong) setLine(null);
    };
    return { doing, line, ink, setInk, left, setLeft, note, take, lift, giveUp, keep };
}
type Holding = ReturnType<typeof useLine>;

/** What to do with the pen in hand. */
function WithPen({ on, month }: { on: Holding; month: string }) {
    const { doing } = on;
    return (
        <div className="space-y-5">
            {doing === "drawing" ? (
                <div>
                    <p className="text-lg leading-snug">Press on the paper and draw. It&apos;s one line: it ends when you let go, or when the ink runs out.</p>
                    <div role="meter" aria-label="Ink left" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(on.left * 100)} className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15">
                        <div className="h-full origin-left bg-amber-100" style={{ transform: `scaleX(${on.left})` }} />
                    </div>
                </div>
            ) : (
                <p className="text-lg leading-snug">Happy with it? Once it&apos;s added it can&apos;t be changed.</p>
            )}
            <Inks month={month} ink={on.ink} onInk={on.setInk} />
            <div className="flex flex-wrap gap-3">
                {doing !== "drawing" && <button type="button" className={MAIN} disabled={doing === "adding"} onClick={() => void on.keep()}>{doing === "adding" ? "Adding it" : "Add it to the picture"}</button>}
                {doing !== "drawing" && <button type="button" className={OTHER} disabled={doing === "adding"} onClick={on.take}>Draw it again</button>}
                <button type="button" className={OTHER} disabled={doing === "adding"} onClick={on.giveUp}>Put the pen down</button>
            </div>
        </div>
    );
}

/** What can be done while no pen is in hand. */
function Looking({ sheet, picked, mine, onPick, onTake, onReplay }: { sheet: Sheet; picked: Line | null; mine: { line: Line | null; today: boolean }; onPick: (l: Line | null) => void; onTake: () => void; onReplay: () => void }) {
    const open = sheet.month === monthOf(sheet.now);
    const found = !!mine.line && picked?.id === mine.line.id;
    return (
        <>
            <p role="status" className="min-h-[3.4rem] text-lg leading-snug"><Said sheet={sheet} picked={picked} mine={mine.line} /></p>
            <div className="flex flex-wrap gap-3">
                {open && !mine.today && <button type="button" className={MAIN} onClick={onTake}>Draw your line</button>}
                {mine.line && <button type="button" className={OTHER} onClick={() => onPick(found ? null : mine.line)}>{found ? "Show them all" : "Find yours"}</button>}
                {sheet.lines.length > 1 && <button type="button" className={OTHER} onClick={onReplay}>Watch it being drawn</button>}
            </div>
            {sheet.lines.length > 0 && <p className="text-sm text-neutral-300">Press a line to see where it was drawn.</p>}
        </>
    );
}

function NoSheet({ down, onAgain }: { down: boolean; onAgain: () => void }) {
    return (
        <>
            <p role="status" className="text-lg leading-snug">{down ? "The picture can't be reached just now." : "Fetching the paper."}</p>
            {down && <button type="button" className={OTHER} onClick={onAgain}>Try again</button>}
        </>
    );
}

export function Drawing() {
    const page = useRef<HTMLDivElement>(null);
    const hand = useRef<SheetHand>(null);
    useEntrance(page);
    const { sheet, down, load, add, takeOut, mine, drewToday } = useDrawing();
    const on = useLine(add);
    const [picked, setPicked] = useState<Line | null>(null);
    const [owner, setOwner] = useState(false);
    useEffect(() => setOwner(new URLSearchParams(window.location.search).has("remove")), []);
    const looking = on.doing === "looking";
    /** Shows the whole picture again, and then does something else with it. */
    const whole = (then?: () => void) => {
        setPicked(null);
        then?.();
    };
    const off = async (id: string, key: string) => {
        const wrong = await takeOut(id, key);
        if (!wrong) setPicked(null);
        return wrong;
    };
    return (
        <div ref={page}>
            <div className="mx-auto grid max-w-[84rem] gap-x-16 gap-y-7 px-5 py-7 md:px-8 lg:min-h-dvh lg:grid-cols-[minmax(18rem,25rem)_1fr] lg:grid-rows-[auto_1fr] lg:py-9">
                <header>
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/" className="text-sm text-neutral-200 transition-colors hover:text-white">← Miit Daga</a>
                    <h1 data-enter="title" className="mt-4 font-display text-[clamp(2.2rem,4.4vw,3.7rem)] font-bold leading-[0.98] tracking-tight">One picture, drawn by everyone</h1>
                    <p data-enter className="mt-4 text-base leading-snug text-neutral-200">Everyone who comes here may add one line a day. When the month ends the picture is framed, and a blank sheet goes up.</p>
                </header>
                <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:w-[min(100%,82dvh)] lg:self-center lg:justify-self-center">
                    {sheet ? (
                        <Paper month={sheet} pen={{ inHand: on.doing === "drawing", ink: on.ink, pts: on.line?.pts ?? NONE }} onPen={on.setLeft} onLift={on.lift} picked={picked} onPick={setPicked} hand={hand} />
                    ) : (
                        <div aria-hidden className="aspect-square w-full bg-[#f4efe3] bg-[url(/drawing/paper.webp)] bg-cover shadow-[14px_40px_60px_rgba(0,0,0,0.45)]" />
                    )}
                </div>
                <div className="space-y-5">
                    {!sheet && <NoSheet down={down} onAgain={() => void load()} />}
                    {sheet && looking && <Looking sheet={sheet} picked={picked} mine={{ line: mine, today: drewToday }} onPick={setPicked} onTake={() => whole(on.take)} onReplay={() => whole(() => hand.current?.replay())} />}
                    {sheet && !looking && <WithPen on={on} month={sheet.month} />}
                    <p role="status" className="text-[15px] text-amber-100">{on.note}</p>
                    {owner && looking && <TakeOut line={picked} onTakeOut={off} />}
                </div>
            </div>
            {sheet && <Gallery months={sheet.months} now={sheet.now} />}
        </div>
    );
}
