// What flies off a part as it dies (stage.tsx).

export type Spark = { x: number; y: number; vx: number; vy: number; born: number; lasts: number };
const MANY = 34;
const FALL = 620; // pixels a second, every second

export function throwSparks(all: Spark[], x: number, y: number) {
    const born = performance.now();
    for (let i = 0; i < MANY; i++) {
        const [way, fast] = [Math.random() * Math.PI * 2, 60 + Math.random() * 300];
        all.push({ x: x + Math.cos(way) * 30, y: y + Math.sin(way) * 16, vx: Math.cos(way) * fast, vy: Math.sin(way) * fast - 130, born: born + Math.random() * 180, lasts: 450 + Math.random() * 650 });
    }
}

export function drawSparks(g: CanvasRenderingContext2D, all: Spark[]) {
    if (!all.length) return;
    const now = performance.now();
    g.lineCap = "round";
    for (const s of all) {
        const t = (now - s.born) / 1000;
        const left = 1 - (now - s.born) / s.lasts;
        if (t < 0 || left <= 0) continue;
        const at = (k: number) => [s.x + s.vx * k, s.y + s.vy * k + 0.5 * FALL * k * k] as const;
        g.strokeStyle = `rgba(255,${Math.round(120 + 130 * left)},${Math.round(60 + 140 * left * left)},${left})`;
        g.lineWidth = 0.8 + 1.4 * left;
        g.beginPath();
        g.moveTo(...at(Math.max(0, t - 0.035)));
        g.lineTo(...at(t));
        g.stroke();
    }
    g.lineCap = "butt";
    const alive = all.filter((s) => now - s.born < s.lasts);
    all.splice(0, all.length, ...alive);
}
