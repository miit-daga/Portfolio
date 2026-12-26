import { REGIONS, best, legOf, type Leg, type Spot } from "@/lib/trip";

// Ringing the whole world (app/journey): a tiny errand to a data centre in each of these
// cities and back, timed by the visitor's own browser. They're Amazon's, which answer
// anyone who asks if they're well.

export const CITIES: { spot: Spot; code: string }[] = [
    { spot: REGIONS.bom1, code: "ap-south-1" },
    { spot: REGIONS.sin1, code: "ap-southeast-1" },
    { spot: REGIONS.hnd1, code: "ap-northeast-1" },
    { spot: REGIONS.icn1, code: "ap-northeast-2" },
    { spot: REGIONS.syd1, code: "ap-southeast-2" },
    { spot: REGIONS.dxb1, code: "me-central-1" },
    { spot: REGIONS.cpt1, code: "af-south-1" },
    { spot: REGIONS.fra1, code: "eu-central-1" },
    { spot: REGIONS.lhr1, code: "eu-west-2" },
    { spot: REGIONS.arn1, code: "eu-north-1" },
    { spot: REGIONS.iad1, code: "us-east-1" },
    { spot: REGIONS.pdx1, code: "us-west-2" },
    { spot: REGIONS.yul1, code: "ca-central-1" },
    { spot: REGIONS.gru1, code: "sa-east-1" },
];
const GOES = 4;
const PATIENCE_MS = 9000;

type Errand = (url: string) => Promise<number>;
const byFetch: Errand = async (url) => {
    const t = performance.now();
    await fetch(url, { mode: "no-cors", cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(PATIENCE_MS) });
    return performance.now() - t;
};

/** Rings one: the first go opens the line and isn't counted; then the best of a few. Null if it doesn't answer. */
async function ringOne(code: string, errand: Errand): Promise<number | null> {
    const url = (n: number) => `https://dynamodb.${code}.amazonaws.com/ping?n=${n}`;
    const all: number[] = [];
    try {
        await errand(url(0));
        for (let i = 1; i <= GOES; i++) all.push(await errand(url(i)));
    } catch {
        // (as many as came back will do)
    }
    return best(all);
}

/** Rings them all at once. The legs of those that answered, quickest first. */
export async function ringAll(you: Spot, onAnswer: (many: number) => void, errand: Errand = byFetch): Promise<Leg[]> {
    let many = 0;
    const all = await Promise.all(
        CITIES.map(async ({ spot, code }) => {
            const ms = await ringOne(code, errand);
            if (ms === null) return null;
            onAnswer(++many);
            return legOf(you, spot, ms);
        }),
    );
    return all.filter((l): l is Leg => !!l).sort((a, b) => a.ms - b.ms);
}

const AIRLINER_M_S = 250;
/** How far an airliner gets in so many thousandths of a second. */
export const flown = (ms: number) => `${Math.round((ms / 1000) * AIRLINER_M_S)} m`;
/** How long an airliner takes to go so far, one way. */
export function byAir(km: number) {
    const h = km / 850 + 0.5;
    if (h < 1) return "under an hour";
    const [whole, half] = [Math.floor(h), h % 1 >= 0.25 && h % 1 < 0.75];
    const hours = h % 1 >= 0.75 ? whole + 1 : whole;
    return `about ${half ? `${hours} and a half` : hours} ${hours === 1 && !half ? "hour" : "hours"}`;
}
/** How much of light's own speed, in a straight cable, that was. */
export const shareOfLight = (l: Pick<Leg, "ms" | "light">) => Math.min(100, Math.round((l.light / Math.max(l.ms, 0.1)) * 100));
