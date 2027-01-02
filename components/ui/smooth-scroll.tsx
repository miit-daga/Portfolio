"use client";
import { useEffect } from "react";
import { isGliding } from "@/lib/scroll-to-section";
import { GLIDES, wheelGlide } from "@/lib/wheel-glide";

// The page's own glide (lib/wheel-glide.ts). It gives way to everything else that scrolls
// or holds the page.

/** Is the page being held still (the solar system view, the asteroid game, a menu or dialog), or on its way to a section? */
const held = () => {
    const { documentElement: html, body } = document;
    return isGliding() || html.style.overflow === "hidden" || body.style.overflow === "hidden" || body.hasAttribute("data-scroll-locked");
};

export function SmoothScroll() {
    useEffect(() => {
        const fits = window.matchMedia(GLIDES);
        let stop: (() => void) | null = null;
        let gone = false;
        const start = async () => {
            const undo = await wheelGlide({ held });
            if (gone || stop || !fits.matches) return undo();
            stop = undo;
        };
        const check = () => {
            if (fits.matches) return void (stop || start());
            stop?.();
            stop = null;
        };
        check();
        fits.addEventListener("change", check);
        return () => {
            gone = true;
            fits.removeEventListener("change", check);
            stop?.();
        };
    }, []);
    return null;
}
