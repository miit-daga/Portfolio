export function Switch({ on, title, line, onFlip }: { on: boolean; title: string; line: string; onFlip: () => void }) {
    return (
        <button type="button" role="switch" aria-checked={on} onClick={onFlip} className="flex w-full items-start gap-3 rounded-lg p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-200">
            <span aria-hidden className={`mt-0.5 h-6 w-10 shrink-0 rounded-full p-0.5 transition-colors ${on ? "bg-teal-400" : "bg-white/20"}`}>
                <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${on ? "translate-x-4" : ""}`} />
            </span>
            <span>
                <span className="block text-[15px] font-medium text-white">{title}</span>
                <span className="block text-[13px] leading-snug text-neutral-400">{line}</span>
            </span>
        </button>
    );
}
