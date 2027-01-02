import { useEffect, useRef, useState } from "react";
import { playPostBeep } from "./crt-sound";
import { dosColours } from "./dos";
import type { Phosphor } from "./pdf-screen";
import { store } from "@/lib/storage";

// The GAMES disk: Snake, in the phosphor's colour.

const COLS = 24;
const ROWS = 14;
const SMALLEST = 11; // px a square, on a screen with next to no room
type P = { x: number; y: number };

export function Snake({ phosphor }: { phosphor: Phosphor }) {
    const c = dosColours(phosphor);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [score, setScore] = useState(0);
    const [best, setBest] = useState(() => Number(store.get("dos-snake-best")) || 0);
    const [state, setState] = useState<"ready" | "play" | "over">("ready");
    const dir = useRef<P>({ x: 1, y: 0 });
    const next = useRef<P>({ x: 1, y: 0 });
    const game = useRef<{ snake: P[]; food: P }>({ snake: [], food: { x: 0, y: 0 } });

    const turn = (d: P) => {
        if (state !== "play") return start(d);
        if (d.x === -dir.current.x && d.y === -dir.current.y) return;
        next.current = d;
    };
    // (it starts off the way of the arrow that started it, unless that is back into itself)
    const start = (d?: P) => {
        game.current.snake = [{ x: 8, y: 7 }, { x: 7, y: 7 }, { x: 6, y: 7 }];
        dir.current = { x: 1, y: 0 };
        next.current = d && d.x !== -1 ? d : { x: 1, y: 0 };
        place();
        setScore(0);
        setState("play");
    };
    const place = () => {
        const g = game.current;
        let f: P;
        do f = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
        while (g.snake.some((s) => s.x === f.x && s.y === f.y));
        g.food = f;
    };

    // Keys: the arrows or WASD; Space starts
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            // (the browser's own shortcuts)
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const k = e.key.toLowerCase();
            const m: Record<string, P> = { arrowup: { x: 0, y: -1 }, w: { x: 0, y: -1 }, arrowdown: { x: 0, y: 1 }, s: { x: 0, y: 1 }, arrowleft: { x: -1, y: 0 }, a: { x: -1, y: 0 }, arrowright: { x: 1, y: 0 }, d: { x: 1, y: 0 } };
            if (m[k]) {
                e.preventDefault();
                turn(m[k]);
            } else if (k === " " && state !== "play") {
                e.preventDefault();
                start();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    });

    // The tick, and drawing
    useEffect(() => {
        const cv = canvasRef.current;
        const ctx = cv?.getContext("2d");
        if (!cv || !ctx) return;
        // as large as the screen has room for, with the lines over and under it in sight too
        let cell = 0;
        const fit = () => {
            const wide = cv.parentElement!.clientWidth / COLS;
            const box = cv.closest<HTMLElement>(".resume-scroll");
            const rest = box ? cv.parentElement!.offsetTop + cv.parentElement!.offsetHeight - cv.offsetHeight + 12 : 0;
            const tall = box ? (box.clientHeight - rest) / ROWS : wide;
            cell = Math.floor(Math.min(wide, Math.max(tall, SMALLEST)));
            cv.style.width = `${cell * COLS}px`;
            cv.style.height = `${cell * ROWS}px`;
        };
        const draw = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            cv.width = cell * COLS * dpr;
            cv.height = cell * ROWS * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.fillStyle = c.bg;
            ctx.fillRect(0, 0, cell * COLS, cell * ROWS);
            ctx.strokeStyle = c.dim;
            ctx.strokeRect(0.5, 0.5, cell * COLS - 1, cell * ROWS - 1);
            const g = game.current;
            ctx.fillStyle = c.text;
            ctx.shadowColor = c.text;
            ctx.shadowBlur = 6;
            g.snake.forEach((s) => ctx.fillRect(s.x * cell + 1, s.y * cell + 1, cell - 2, cell - 2));
            if (g.snake.length) ctx.fillRect(g.food.x * cell + cell / 4, g.food.y * cell + cell / 4, cell / 2, cell / 2);
            ctx.shadowBlur = 0;
        };
        const refit = () => {
            fit();
            draw();
        };
        refit();
        window.addEventListener("resize", refit);
        const undo = () => window.removeEventListener("resize", refit);
        if (state !== "play") return undo;
        const id = window.setInterval(() => {
            const g = game.current;
            dir.current = next.current;
            const head = { x: g.snake[0].x + dir.current.x, y: g.snake[0].y + dir.current.y };
            const inside = head.x === Math.max(0, Math.min(COLS - 1, head.x)) && head.y === Math.max(0, Math.min(ROWS - 1, head.y));
            if (!inside || g.snake.some((s) => s.x === head.x && s.y === head.y)) {
                setState("over");
                setBest((b) => {
                    const nb = Math.max(b, g.snake.length - 3);
                    store.set("dos-snake-best", String(nb));
                    return nb;
                });
                return;
            }
            g.snake.unshift(head);
            if (head.x === g.food.x && head.y === g.food.y) {
                setScore(g.snake.length - 3);
                playPostBeep();
                place();
            } else g.snake.pop();
            draw();
        }, 120);
        return () => {
            undo();
            window.clearInterval(id);
        };
    }, [state, c.bg, c.dim, c.text]);

    const pad = "flex h-9 w-9 items-center justify-center border text-sm";
    return (
        <div>
            <p className="mb-2 flex justify-between">
                <span>SNAKE</span>
                <span>
                    SCORE {score} · BEST {best}
                </span>
            </p>
            <canvas ref={canvasRef} className="mx-auto block touch-none" aria-label="Snake" />
            <p className="mt-2">
                {state === "ready" ? "Arrows or WASD to steer. Space, or an arrow, to start." : state === "over" ? "GAME OVER. Space, or an arrow, to play again." : "\u00a0"}
            </p>
            {/* on a touch screen, a pad of arrows */}
            <div className="mt-2 grid w-max grid-cols-3 gap-1 sm:hidden">
                <span />
                <button type="button" className={pad} style={{ borderColor: c.dim }} onClick={() => turn({ x: 0, y: -1 })} aria-label="Up">↑</button>
                <span />
                <button type="button" className={pad} style={{ borderColor: c.dim }} onClick={() => turn({ x: -1, y: 0 })} aria-label="Left">←</button>
                <button type="button" className={pad} style={{ borderColor: c.dim }} onClick={() => turn({ x: 0, y: 1 })} aria-label="Down">↓</button>
                <button type="button" className={pad} style={{ borderColor: c.dim }} onClick={() => turn({ x: 1, y: 0 })} aria-label="Right">→</button>
            </div>
            <p className="mt-2" style={{ color: c.dim }}>
                More games in the terminal: type PLAY there.
            </p>
        </div>
    );
}
