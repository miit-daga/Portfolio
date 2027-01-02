// The visitor's side of the guestbook (app/api/guestbook): signing it from the main
// page, the resume computer or the desk's phone, and remembering which entries are theirs.

import { store, visit } from "@/lib/storage";

const MINE_KEY = "guestbook-mine";

export type Signature = { id: string; name: string; message: string; at: string };

/** This visit's callsign, if one has been given. */
export const savedCallsign = () => visit.get("visitor-callsign") ?? "";

export function readMine(): string[] {
    try {
        return JSON.parse(store.get(MINE_KEY) || "[]");
    } catch {
        return [];
    }
}

/** Sends a signature, and keeps its id so that it shows as theirs. Throws where
 *  nothing came back at all. */
export async function signGuestbook(name: string, message: string) {
    const res = await fetch("/api/guestbook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, message }) });
    const data: { entry?: Signature; error?: string } = await res.json().catch(() => ({}));
    if (res.ok && data?.entry) store.set(MINE_KEY, JSON.stringify([...readMine(), data.entry.id].slice(-20)));
    return { ok: res.ok, entry: data?.entry, error: data?.error };
}
