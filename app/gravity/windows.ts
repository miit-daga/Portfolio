import type { Star } from "@/lib/gravity";

// The other open windows (gravity.tsx): each tells the rest, every frame, where its star
// is on the screen and where its bodies are. One that says nothing for a while (closed,
// or hidden behind a tab, where browsers stop it) is taken to be gone.

export const KINDS = ["yellow", "blue", "red", "white"] as const;
export type Kind = (typeof KINDS)[number];
export type Peer = { star: Star; kind: Kind; xy: Float32Array; was: Float32Array; heard: number };
type Said = { id: string; bye?: true; x: number; y: number; kind: Kind; xy: Float32Array };

const QUIET_MS = 900;

export function joinWindows(id: string) {
    const peers = new Map<string, Peer>();
    const line = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("two-windows");
    const onSaid = (e: MessageEvent<Said>) => {
        const m = e.data;
        if (m.bye) return void peers.delete(m.id);
        const known = peers.get(m.id);
        peers.set(m.id, { star: { id: m.id, x: m.x, y: m.y }, kind: m.kind, xy: m.xy, was: known?.xy ?? m.xy, heard: performance.now() });
    };
    line?.addEventListener("message", onSaid);
    const bye = () => line?.postMessage({ id, bye: true });
    window.addEventListener("pagehide", bye);
    return {
        /** Everyone still talking. */
        others() {
            const now = performance.now();
            for (const [k, p] of peers) if (now - p.heard > QUIET_MS) peers.delete(k);
            return [...peers.values()];
        },
        say: (star: Star, kind: Kind, xy: Float32Array) => line?.postMessage({ id, x: star.x, y: star.y, kind, xy } satisfies Said),
        leave() {
            bye();
            window.removeEventListener("pagehide", bye);
            line?.close();
        },
    };
}

/** Where the page's own top left corner is on the screen. */
export function trackCorner() {
    // (the browser's bars, guessed at first, then known exactly once the pointer moves over the page)
    let bars = { x: (window.outerWidth - window.innerWidth) / 2, y: window.outerHeight - window.innerHeight };
    const onMove = (e: MouseEvent) => {
        const next = { x: e.screenX - e.clientX - window.screenX, y: e.screenY - e.clientY - window.screenY };
        if (next.x >= 0 && next.y >= 0 && next.y < 400) bars = next;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return { now: () => ({ x: window.screenX + bars.x, y: window.screenY + bars.y }), stop: () => window.removeEventListener("mousemove", onMove) };
}
