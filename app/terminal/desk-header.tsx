/** The name over the desk (desk.tsx), and the ways out of it: full screen, the plain terminal, or closing it. */
export function DeskHeader({ onFull }: { onFull: () => void }) {
    return (
        <>
            <div className="absolute left-[30px] top-[26px]">
                <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-teal-300/80">Crew terminal</p>
                <p className="font-display text-[22px] font-bold tracking-tight">Miit Daga · Terminal</p>
                <p className="mt-1 text-[13px] text-neutral-200">In the Cupola of the ISS <span className="text-neutral-400">· photo: NASA</span></p>
            </div>
            <div className="absolute right-[30px] top-[30px] flex gap-2">
                <button type="button" onClick={onFull} className="rounded-full border border-white/15 bg-black/60 px-4 py-2 text-sm text-neutral-200 transition-colors hover:border-white/30 hover:text-white">
                    Full screen
                </button>
                <a href="/terminal.html?bare=1" className="rounded-full border border-white/15 bg-black/60 px-4 py-2 text-sm text-neutral-200 transition-colors hover:border-white/30 hover:text-white">
                    Plain
                </a>
                <button
                    type="button"
                    onClick={() => {
                        window.close();
                        window.setTimeout(() => (window.location.href = "/"), 150);
                    }}
                    className="rounded-full border border-white/15 bg-black/60 px-4 py-2 text-sm text-neutral-200 transition-colors hover:border-white/30 hover:text-white"
                >
                    ✕ Close
                </button>
            </div>
        </>
    );
}
