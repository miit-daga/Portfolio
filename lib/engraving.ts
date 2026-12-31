// The fine lines of a security print, as SVG paths: the crew card's
// (components/ui/crew-card.tsx) and the visitor pass's (components/ui/visitor-pass.ts).

const line = (points: string[]) => `M${points.join("L")}`;

const TIMES = 14;
/** One curve, turned a little further each time: a rosette of so many waves, so deep. */
export const rosette = (cx: number, cy: number, r: number, waves: number, deep: number) =>
    Array.from({ length: TIMES }, (_, k) => {
        const turn = (k / TIMES) * ((Math.PI * 2) / waves);
        const points = Array.from({ length: 121 }, (_, i) => {
            const a = (i / 120) * Math.PI * 2;
            const at = r * (1 + deep * Math.sin(waves * a + turn * waves));
            return `${(cx + Math.cos(a) * at).toFixed(1)} ${(cy + Math.sin(a) * at).toFixed(1)}`;
        });
        return `${line(points)}Z`;
    });

/** Rows of waves across a card `w` wide and `h` tall, drawn for one 420 wide. */
export const waves = (w: number, h: number) => {
    const k = w / 420;
    return Array.from({ length: Math.ceil(h / (12.6 * k)) + 1 }, (_, row) =>
        line(Array.from({ length: 43 }, (_, i) => `${(i * 10 * k).toFixed(1)} ${((row * 12.6 + Math.sin(i * 0.42 + row * 0.33) * 7 + Math.sin(i * 0.17) * 9) * k).toFixed(1)}`)),
    );
};
