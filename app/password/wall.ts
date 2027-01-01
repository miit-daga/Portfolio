import { isCalm } from "@/lib/motion";

// Behind it all: the list, going by, as a guesser would run down it. It hurries whenever
// something new is typed.

const [ROW, SIZE] = [30, 15];
const IDLES = 14; // pixels a second, with nothing new
const TAILS = ["", "", "1", "123", "", "!", "2024", "", "@123", "07", "", "1!", "99", ""];

export function makeWall(canvas: HTMLCanvasElement) {
    const g = canvas.getContext("2d");
    let words: string[] = [];
    let [at, speed, was, wide, skip] = [0, IDLES, 0, 0, false];
    const wordAt = (row: number, col: number) => {
        const n = (row * 7 + col) % words.length;
        const w = words[n];
        const tail = TAILS[(row * 5 + col * 3) % TAILS.length];
        return (row + col) % 4 ? w + tail : w[0].toUpperCase() + w.slice(1) + tail;
    };
    return {
        give: (list: string[]) => void (words = list),
        hurry: () => void (speed = 900),
        hurrying: () => words.length > 0 && speed > 40,
        paint(now: number) {
            const [w, h, k] = [canvas.clientWidth, canvas.clientHeight, Math.min(1.5, window.devicePixelRatio || 1)];
            if (!g || !w || !words.length) return;
            // (going slowly, half as many pictures of it will do)
            skip = !skip && speed < IDLES * 2 && wide === w;
            if (skip) return;
            const dt = Math.min(0.1, (now - was) / 1000);
            if (isCalm() && was && wide === w) return void (speed = IDLES); // (drawn once: nothing to hurry)
            [was, wide] = [now, w];
            if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) Object.assign(canvas, { width: Math.round(w * k), height: Math.round(h * k) });
            speed += (IDLES - speed) * Math.min(1, dt * 2.6);
            at += speed * dt;
            g.setTransform(k, 0, 0, k, 0, 0);
            g.clearRect(0, 0, w, h);
            g.font = `${SIZE}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            const cols = Math.ceil(w / 170);
            const first = Math.floor(at / ROW);
            for (let r = 0; r <= h / ROW + 1; r++) {
                for (let c = 0; c < cols; c++) {
                    // (thinner away from the right of the page, where there's nothing to read over it)
                    const off = Math.hypot((c * 170 + 60) / w - 0.72, ((r * ROW) / h - 0.45) * 0.8);
                    const seen = Math.max(0, 1 - Math.max(0, off - 0.06) / 0.56);
                    if (seen <= 0) continue;
                    // (each column a little faster or slower than the next would jar: they only start apart)
                    g.fillStyle = `rgba(255,255,255,${(seen * (0.05 + 0.05 * ((((first + r) * 13 + c * 7) % 5) / 4))).toFixed(3)})`;
                    g.fillText(wordAt(first + r, c), c * 170 + 16, r * ROW - (at % ROW) + SIZE);
                }
            }
        },
    };
}
