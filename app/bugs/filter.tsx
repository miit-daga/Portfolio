"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SIDE, runErosion, type Picture, type Ran } from "@/lib/bugs";
import { gsap, useMotion } from "@/lib/motion";
import { Bench, PANEL, PRESS, type Fix } from "./bench";

// SciPy's grey erosion, on SciPy's own test photo, with the squares it looks at to be
// switched on and off (SciPy #27357).

const FIX: Fix = {
    project: "SciPy", about: "Python's core library for scientific computing", rgb: "125,190,255", pr: 27357, href: "https://github.com/scipy/scipy/pull/27357",
    title: "The filter that took Python down with it",
    story: "This filter makes each dot as dark as the darkest of its neighbours. The squares say which neighbours count. Try a few shapes, then switch them all off.",
    diff: [[" ", "footprint = np.asarray(footprint, dtype=bool)"], ["+", "if not footprint.any():"], ["+", '    raise ValueError("All-zero footprint is not supported.")']],
    tail: "Eight functions go through this one spot. With no neighbours to look at, they went down. Now they say what's wrong. It's planned for SciPy 2.1.0.",
};
const shape = (on: (x: number, y: number) => boolean) => Array.from({ length: SIDE * SIDE }, (_, i) => on(i % SIDE, Math.floor(i / SIDE)));
const SHAPES: [name: string, squares: boolean[]][] = [["A block", shape((x, y) => x > 0 && x < 4 && y > 0 && y < 4)], ["A line", shape((_, y) => y === 2)], ["A cross", shape((x, y) => x === 2 || y === 2)], ["None", shape(() => false)]];

function usePhoto() {
    const [photo, setPhoto] = useState<Picture | null>(null);
    useEffect(() => {
        const im = new Image();
        im.onload = () => {
            const [w, h] = [im.naturalWidth, im.naturalHeight];
            const g = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d");
            if (!g) return;
            g.drawImage(im, 0, 0);
            const all = g.getImageData(0, 0, w, h).data;
            setPhoto({ w, h, px: Uint8ClampedArray.from({ length: w * h }, (_, i) => all[i * 4]) });
        };
        im.src = "/bugs/raccoon.webp";
    }, []);
    return photo;
}

function Shown({ picture }: { picture: Picture }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const g = canvas.current?.getContext("2d");
        if (!g) return;
        const all = g.createImageData(picture.w, picture.h);
        picture.px.forEach((v, i) => all.data.set([v, v, v, 255], i * 4));
        g.putImageData(all, 0, 0);
    }, [picture]);
    return <canvas ref={canvas} width={picture.w} height={picture.h} role="img" aria-label="A raccoon, through the filter" className="absolute inset-0 h-full w-full object-cover" />;
}

function Terminal({ tone, children }: { tone: string; children: ReactNode }) {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, (el) => void gsap.from(el, { opacity: 0, duration: 0.12, repeat: 4, yoyo: true, ease: "none" }));
    return <div ref={box} role="alert" className={`absolute inset-0 flex flex-col justify-end bg-black p-5 font-mono text-[13px] leading-relaxed sm:text-sm ${tone}`}>{children}</div>;
}

/** What came of it: the picture; or what took its place. */
function Result({ ran, photo }: { ran: Ran; photo: Picture }) {
    const asked = <><p className="text-neutral-500">&gt;&gt;&gt; empty = np.zeros((5, 5), bool)</p><p className="text-neutral-500">&gt;&gt;&gt; grey_erosion(photo, footprint=empty, structure=s)</p></>;
    if (ran.kind === "crash") return <Terminal tone="text-rose-300">{asked}<p>Segmentation fault (core dumped)</p><p className="mt-3 font-sans text-base text-neutral-200">Python is gone, and everything it was holding with it. No reason given.</p></Terminal>;
    if (ran.kind === "error") return <Terminal tone="text-amber-200">{asked}<p>{ran.text}</p><p className="mt-3 font-sans text-base text-neutral-200">It says what&apos;s wrong, and Python carries on.</p></Terminal>;
    return (
        <>
            <Shown picture={ran.kind === "picture" ? ran.picture : photo} />
            {ran.kind === "nothing" && <p role="alert" className="absolute inset-x-0 bottom-0 bg-black/80 p-4 text-[15px] leading-snug text-rose-200">The picture came back untouched, with no word that anything was wrong.</p>}
        </>
    );
}

function Squares({ squares, onSquares }: { squares: boolean[]; onSquares: (s: boolean[]) => void }) {
    return (
        <div>
            <p className="text-sm text-neutral-300">Neighbours that count</p>
            <div className="mt-2 grid w-fit grid-cols-5 gap-1">
                {squares.map((on, i) => <button key={i} type="button" aria-pressed={on} aria-label={`Row ${Math.floor(i / SIDE) + 1}, column ${(i % SIDE) + 1}`} onClick={() => onSquares(squares.map((v, k) => (k === i ? !v : v)))} className={`h-9 w-9 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${on ? "bg-[rgb(var(--c))]" : "bg-white/15 hover:bg-white/30"} ${i === 12 ? "outline outline-1 -outline-offset-4 outline-black/40" : ""}`} />)}
            </div>
            <div className="mt-3 flex max-w-[14rem] flex-wrap gap-2">
                {SHAPES.map(([name, s]) => <button key={name} type="button" onClick={() => onSquares(s)} className={`${PRESS} !min-h-10 !px-3 !text-sm`}>{name}</button>)}
            </div>
        </div>
    );
}

export function Filter() {
    const [fixed, setFixed] = useState(false);
    const [mac, setMac] = useState(false);
    const [squares, setSquares] = useState(SHAPES[0][1]);
    const photo = usePhoto();
    const ran = useMemo(() => photo && runErosion(photo, squares, { fixed, mac }), [photo, squares, fixed, mac]);
    return (
        <Bench fix={FIX} fixed={fixed} onFix={setFixed}>
            <div className={`${PANEL} sm:flex`}>
                <div className="relative aspect-[8/7] min-w-0 flex-1 bg-black">{ran && photo && <Result ran={ran} photo={photo} />}</div>
                <div className="p-5 sm:w-64 sm:shrink-0">
                    <Squares squares={squares} onSquares={setSquares} />
                    <div role="group" aria-label="Which computer" className="mt-4 flex gap-1 rounded-lg bg-white/10 p-1 text-sm">
                        {[false, true].map((v) => <button key={String(v)} type="button" aria-pressed={mac === v} onClick={() => setMac(v)} className={`h-9 flex-1 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${mac === v ? "bg-white/90 text-neutral-950" : "text-neutral-200"}`}>{v ? "On a Mac" : "On Linux"}</button>)}
                    </div>
                </div>
            </div>
        </Bench>
    );
}
