import { useLayoutEffect, useState, type RefObject } from "react";

// What the two flights by scroll have in common (app/isro, app/time-machine): where
// they're shown, keeping their place on a page that grows, and the way past them.

const FITS = "(min-width: 1024px) and (min-height: 560px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/** Whether this screen gets the flight. */
export function useFits() {
    const [shown, setShown] = useState(false);
    useLayoutEffect(() => {
        const fits = window.matchMedia(FITS);
        const read = () => setShown(fits.matches);
        read();
        fits.addEventListener("change", read);
        return () => fits.removeEventListener("change", read);
    }, []);
    return [shown, setShown] as const;
}

/** Something above growing moves a flight down: measured again once the page rests. Gives back how to stop. */
export function refreshAsPageGrows(trigger: { refresh: (safe?: boolean) => void }) {
    let height = document.body.scrollHeight;
    let timer = 0;
    const ro = new ResizeObserver(() => {
        if (document.body.scrollHeight === height) return;
        height = document.body.scrollHeight;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => trigger.refresh(true), 200);
    });
    ro.observe(document.body);
    return () => {
        ro.disconnect();
        window.clearTimeout(timer);
    };
}

export function SkipFlight({ box, children }: { box: RefObject<HTMLElement | null>; children: string }) {
    return (
        <button
            type="button"
            onClick={() => {
                const el = box.current;
                if (el) window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - 40, behavior: "instant" as ScrollBehavior });
            }}
            className="absolute bottom-6 right-6 min-h-10 rounded-full border border-white/25 bg-black/60 px-5 text-sm font-medium text-white transition-colors hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
            {children}
        </button>
    );
}
