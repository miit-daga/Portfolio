"use client";
import { useState } from "react";
import { DESTINATIONS, MAX_NAME, MAX_TEXT, NAMES, briefly, travelMs, type Destination, type Mail, type Places } from "@/lib/light-mail";

// Writing a message, and choosing where it goes: how long each way takes, now.

const FIELD = "w-full rounded-lg border border-white/15 bg-black/60 px-3 text-base text-white placeholder:text-neutral-500 focus:border-teal-300/70 focus:outline-none";
const upper = (s: string) => s.replace(/^the /, "The ");

export function Composer({ places, send, to, onTo, onSent }: { places: Places; to: Destination; onTo: (d: Destination) => void; send: (m: { text: string; name: string; to: Destination }) => Promise<Mail | string>; onSent: (m: Mail) => void }) {
    const [text, setText] = useState("");
    const [name, setName] = useState("");
    const [busy, setBusy] = useState(false);
    const [wrong, setWrong] = useState("");

    const go = async (e: React.FormEvent) => {
        e.preventDefault();
        if (busy) return;
        if (!text.trim()) return setWrong("Write something first.");
        setBusy(true);
        setWrong("");
        const sent = await send({ text, name, to });
        setBusy(false);
        if (typeof sent === "string") return setWrong(sent);
        setText("");
        onSent(sent);
    };

    return (
        <form onSubmit={go}>
            <label htmlFor="ls-text" className="text-sm text-neutral-300">
                Your message
            </label>
            <textarea id="ls-text" value={text} maxLength={MAX_TEXT} rows={2} onChange={(e) => setText(e.target.value)} placeholder="Is anyone out there?" className={`${FIELD} mt-1.5 resize-none py-2.5`} />
            <fieldset className="mt-3">
                <legend className="text-sm text-neutral-300">Send it to</legend>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {DESTINATIONS.map((d) => (
                        <label key={d} className="relative cursor-pointer rounded-lg border border-white/10 bg-black/50 px-2.5 py-1 last:col-span-2 transition-colors hover:border-white/30 has-[:checked]:border-teal-300 has-[:checked]:bg-teal-300/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-teal-200">
                            <input type="radio" name="to" value={d} checked={to === d} onChange={() => onTo(d)} className="sr-only" />
                            <span className="block text-[15px] font-medium leading-snug text-white">{upper(NAMES[d])}</span>
                            <span className="block text-[13px] text-neutral-400">{briefly(travelMs(places[d]))}</span>
                        </label>
                    ))}
                </div>
            </fieldset>
            <div className="mt-3 flex gap-2">
                <input value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} aria-label="Your name (optional)" placeholder="Your name (optional)" autoComplete="given-name" className={`${FIELD} h-11 min-w-0 flex-1`} />
                <button type="submit" disabled={busy} className="h-11 shrink-0 rounded-lg bg-teal-300 px-6 font-semibold text-neutral-950 transition-colors hover:bg-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60">
                    {busy ? "Sending" : "Send"}
                </button>
            </div>
            <p role="status" className={`mt-2.5 text-[13px] leading-snug ${wrong ? "text-amber-300" : "text-neutral-400"}`}>
                {wrong || "Sealed until it arrives. Then it's public, with your city."}
            </p>
        </form>
    );
}
