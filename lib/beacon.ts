// Sends JSON that has to get out even as the page reloads or closes: a beacon,
// else a fetch kept alive. It never says how it went.
export function postBeacon(url: string, body: string) {
    try {
        if (navigator.sendBeacon?.(url, new Blob([body], { type: "application/json" }))) return;
    } catch {
        /* the fetch, then */
    }
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
}
