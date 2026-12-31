export type Shipped = { what: string; at: string; url: string };

// What a visitor would notice: features, fixes and speed, not notes or chores
const WORTH = /^(?:feat|fix|perf)(?:\([^)]*\))?: (.+)/;

/** The newest commit worth telling, in its own first line, from a list newest first. */
export function newestShipped(commits: { message: string; at: string; url: string }[]): Shipped | null {
    for (const { message, at, url } of commits) {
        const what = WORTH.exec(message.split("\n")[0])?.[1].trim();
        if (what && at) return { what: what[0].toUpperCase() + what.slice(1), at, url };
    }
    return null;
}

/** "just now", "3 hours ago", "2 days ago". */
export function since(iso: string, now = Date.now()): string {
    const minutes = Math.max(0, now - Date.parse(iso)) / 60_000;
    for (const [unit, size] of [["day", 1440], ["hour", 60], ["minute", 1]] as const) {
        const n = Math.floor(minutes / size);
        if (n) return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
    }
    return "just now";
}
