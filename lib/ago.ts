/** How long since a moment (ms since 1970), in words: "5 min ago", "3 h ago", "4 days ago". */
export function ago(t: number) {
    const m = Math.round((Date.now() - t) / 60_000);
    if (m < 60) return `${Math.max(1, m)} min ago`;
    const h = Math.round(m / 60);
    return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}
