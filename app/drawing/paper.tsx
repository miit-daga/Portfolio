"use client";
import { useEffect, useMemo, useRef, type Ref } from "react";
import { SIDE, inksOf, lineAt, unpack, type Line, type Point, type Sheet as Month } from "@/lib/drawing";
import { blank, drawInk, inked, wet } from "./ink";
import { Sheet, type SheetHand } from "./sheet";
import { usePen } from "./use-pen";

// The paper on the wall: the lines on it, the one being drawn, and whose is under the pointer.

const NEAR = 70; // steps from a line that still count as pointing at it

export type Pen = { inHand: boolean; ink: number; pts: Point[] };
type Props = {
    month: Month;
    pen: Pen;
    onPen: (left: number) => void;
    onLift: (pts: Point[]) => void;
    picked: Line | null;
    onPick: (l: Line | null) => void;
    hand: Ref<SheetHand>;
};

const PIN = "absolute top-[1.4%] h-[11px] w-[11px] rounded-full bg-[radial-gradient(circle_at_35%_30%,#f7e3ae,#b58a3c_45%,#5e4315)] shadow-[2px_4px_4px_rgba(0,0,0,0.45)]";

export function Paper({ month, pen, onPen, onLift, picked, onPick, hand }: Props) {
    const box = useRef<HTMLDivElement>(null);
    const over = useRef<HTMLCanvasElement>(null);
    const hex = inksOf(month.month)[pen.ink].hex;
    const all = useMemo(() => month.lines.map((line) => ({ line, pts: unpack(line.path) })), [month.lines]);
    usePen(box, pen.inHand, {
        onLine: (pts, left, nib) => {
            const g = over.current && blank(over.current);
            if (!g) return;
            drawInk(g, wet(pts, hex));
            if (nib) {
                const k = g.canvas.width / SIDE;
                g.strokeStyle = hex;
                g.lineWidth = 2;
                g.beginPath();
                g.arc(nib[0] * k, nib[1] * k, 9, 0, 7);
                g.stroke();
            }
            onPen(left);
        },
        onLift,
    });
    useEffect(() => {
        const g = over.current && blank(over.current);
        if (!g) return;
        if (pen.pts.length) drawInk(g, wet(pen.pts, hex));
        else if (picked) drawInk(g, inked(picked, month.month), 1, 1.35);
        // (putting the pen down clears what it left, even with no line)
    }, [pen.pts, pen.inHand, hex, picked, month.month]);
    const looking = !pen.inHand && !pen.pts.length;
    // (one that was pressed stays, wherever the pointer goes next)
    const pressed = useRef<string | null>(null);
    const pick = (e: React.PointerEvent, press = false) => {
        if (!looking || (!press && picked && pressed.current === picked.id)) return;
        const b = e.currentTarget.getBoundingClientRect();
        const found = lineAt(all, [((e.clientX - b.left) / b.width) * SIDE, ((e.clientY - b.top) / b.height) * SIDE], NEAR);
        if (press) pressed.current = found?.id ?? null;
        if (found?.id !== picked?.id) onPick(found);
    };
    const said = pen.inHand ? { role: "application", "aria-label": "The paper. The arrow keys move the pen, Enter puts it down and lifts it.", tabIndex: 0 } : { role: "img", "aria-label": `The picture so far: ${month.lines.length} lines` };
    return (
        <div
            ref={box}
            {...said}
            data-paper
            onPointerDown={(e) => pick(e, true)}
            onPointerMove={(e) => e.pointerType === "mouse" && pick(e)}
            onPointerLeave={() => looking && picked && pressed.current !== picked.id && onPick(null)}
            className={`relative aspect-square w-full bg-[#f4efe3] bg-[url(/drawing/paper.webp)] bg-cover shadow-[0_1px_1px_rgba(0,0,0,0.5),6px_14px_18px_rgba(0,0,0,0.4),14px_40px_60px_rgba(0,0,0,0.45)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${pen.inHand ? "cursor-crosshair touch-none select-none" : ""}`}
        >
            <span aria-hidden className={`${PIN} left-[1.4%]`} />
            <span aria-hidden className={`${PIN} right-[1.4%]`} />
            <Sheet ref={hand} lines={month.lines} month={month.month} first={Math.min(3.5, 0.5 + month.lines.length * 0.2)} className={picked && looking ? "opacity-20" : ""} />
            <canvas ref={over} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full mix-blend-multiply" />
        </div>
    );
}
