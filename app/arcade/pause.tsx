"use client";
import { useEffect, useRef } from "react";
import { GAME_BUTTON } from "./fullscreen";

// Pausing, the same in every arcade game: the button, P, or leaving the tab (or
// the window) stops the game, and coming back counts down from three first, so
// nobody is dropped straight into a rock.

export type Pause = { on: boolean; count: number };
export const RUNNING: Pause = { on: false, count: 0 };

export function makePause(opts: {
    /** whether there's anything to pause: a game being played */
    playing: () => boolean;
    onChange: (p: Pause) => void;
    /** stopped, and going again (after the countdown) */
    onStop?: () => void;
    onGo?: () => void;
    /** Esc pauses too, before it can leave the game (arcade.tsx); once paused, the next one leaves */
    escPauses?: boolean;
}) {
    let state: Pause = RUNNING;
    let timer = 0;
    const set = (p: Pause) => {
        state = p;
        opts.onChange(p);
    };
    const pause = () => {
        window.clearTimeout(timer);
        if (!opts.playing()) return;
        // (counting in is going again: stop it all over)
        const was = state.on && !state.count;
        set({ on: true, count: 0 });
        if (!was) opts.onStop?.();
    };
    const tick = (n: number) => {
        if (n === 0) {
            set(RUNNING);
            opts.onGo?.();
            return;
        }
        set({ on: true, count: n });
        timer = window.setTimeout(() => tick(n - 1), 700);
    };
    const resume = () => {
        if (!state.on || state.count) return;
        tick(3);
    };
    /** A start with the count: the game is held till it's done. */
    const countIn = () => {
        window.clearTimeout(timer);
        tick(3);
    };
    // (over, or left: no pause to go back to)
    const clear = () => {
        window.clearTimeout(timer);
        if (state.on) set(RUNNING);
    };
    const away = () => document.hidden && pause();
    // (with the pointer locked or full screen on, the browser takes Esc itself)
    const esc = (e: KeyboardEvent) => {
        if (e.key !== "Escape" || !opts.escPauses || !opts.playing() || (state.on && !state.count) || document.pointerLockElement || document.fullscreenElement) return;
        e.stopPropagation();
        pause();
    };
    window.addEventListener("keydown", esc, true);
    document.addEventListener("visibilitychange", away);
    window.addEventListener("blur", pause);
    return {
        held: () => state.on,
        pause,
        resume,
        countIn,
        toggle: () => (state.on && !state.count ? resume() : pause()),
        clear,
        dispose: () => {
            window.clearTimeout(timer);
            document.removeEventListener("visibilitychange", away);
            window.removeEventListener("blur", pause);
            window.removeEventListener("keydown", esc, true);
        },
    };
}
export type PauseControl = ReturnType<typeof makePause>;

/** The pause button, among a game's others. */
export function PauseButton({ onClick }: { onClick: () => void }) {
    return (
        <button
            type="button"
            onClick={(e) => {
                // (so Space doesn't press it again)
                e.currentTarget.blur();
                onClick();
            }}
            aria-label="Pause"
            title="Pause (P)"
            className={GAME_BUTTON}
        >
            <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
                <rect x="3.5" y="2.5" width="3" height="11" rx="1" />
                <rect x="9.5" y="2.5" width="3" height="11" rx="1" />
            </svg>
        </button>
    );
}

/** The screen over a paused game: resume, or leave; then the countdown. */
export function PauseScreen({ pause, onResume, onExit, note }: { pause: Pause; onResume: (e: React.MouseEvent) => void; onExit: () => void; note?: string }) {
    const go = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (pause.on && !pause.count) go.current?.focus({ preventScroll: true });
    }, [pause]);
    if (!pause.on) return null;
    if (pause.count)
        return (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center" role="status">
                <span key={pause.count} className="font-display animate-[arcade-count_0.7s_ease-out_forwards] text-8xl font-bold text-white drop-shadow-[0_0_24px_rgba(0,0,0,0.9)]">
                    {pause.count}
                </span>
            </div>
        );
    return (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm">
            <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-black/70 p-6 text-center">
                <h2 className="font-display text-3xl font-bold">Paused</h2>
                {note && <p className="mt-2 text-sm leading-relaxed text-neutral-300">{note}</p>}
                <div className="mt-5 flex justify-center gap-2">
                    <button ref={go} type="button" onClick={onResume} className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-neutral-200">
                        Resume
                    </button>
                    <button type="button" onClick={onExit} className="rounded-full border border-white/20 px-5 py-2.5 text-sm text-neutral-200 hover:border-white/40">
                        Leave
                    </button>
                </div>
            </div>
        </div>
    );
}
