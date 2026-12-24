/** The mission sticker on the resume computer's front. */
export function MissionSticker() {
    return (
        <div className="hidden shrink-0 items-center gap-2 rounded-md bg-[#1b2440] px-2 py-1 shadow-sm sm:flex sm:px-2.5 sm:py-1.5" style={{ boxShadow: "0 1px 0 rgba(255,255,255,0.4), inset 0 0 0 1px rgba(255,255,255,0.08)" }}>
            <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden>
                <circle cx="12" cy="12" r="10" fill="#0b1226" stroke="#fbbf24" strokeWidth="1.2" />
                <ellipse cx="12" cy="12" rx="10" ry="3.5" fill="none" stroke="#7dd3fc" strokeWidth="0.9" transform="rotate(-20 12 12)" />
                <path d="M12 6.5l1.2 3.3 3.3 1.2-3.3 1.2L12 15.5l-1.2-3.3-3.3-1.2 3.3-1.2z" fill="#fde68a" />
            </svg>
            <span className="font-mono text-[8px] font-bold uppercase leading-tight tracking-[0.18em] text-amber-200 sm:text-[9px]">
                miit-1<span className="block text-[7px] font-medium text-sky-300/80 sm:text-[8px]">crew terminal</span>
            </span>
        </div>
    );
}
