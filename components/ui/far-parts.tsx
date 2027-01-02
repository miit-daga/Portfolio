"use client";
import { useEffect } from "react";
import { pageY } from "@/lib/page-y";

// At each frame it draws, the browser goes through all the page is made of, seen or
// not, to work out what is drawn over what: on a page this long that was most of the
// work of every frame, and the hero, left behind at the top, the most of that. So a
// part of the page that's well out of view is marked data-left-out, and globals.css has the
// browser leave it out until it's near again (content-visibility). It keeps its
// place, and can still be searched, tabbed to and read out.

// How far out of view, in px: marked beyond FAR once the page is still, and back well
// before it's seen (and before anything in it that gets ready 1,100 px ahead)
const FAR = 2200;
const NEAR = 1500;
type Part = { el: HTMLElement; top: number; bottom: number };

export function FarParts() {
    useEffect(() => {
        if (!CSS.supports("content-visibility", "auto")) return;
        let parts: Part[] = [];
        let still = 0;
        const gap = (p: Part, y: number) => Math.max(p.top - y - window.innerHeight, y - p.bottom);
        // the page is still: measure the parts, and leave out the far ones
        const rest = () => {
            const y = window.scrollY;
            parts = [...document.querySelectorAll<HTMLElement>("[data-may-rest]")].map((el) => {
                const b = el.getBoundingClientRect();
                return { el, top: b.top + y, bottom: b.bottom + y };
            });
            for (const p of parts) {
                if (p.el.hasAttribute("data-left-out") || gap(p, y) < FAR) continue;
                // (the hero's height is the window's, said in globals.css)
                p.el.style.setProperty("--tall", `${p.bottom - p.top}px`);
                p.el.setAttribute("data-left-out", "");
            }
        };
        const later = () => {
            window.clearTimeout(still);
            still = window.setTimeout(rest, 600);
        };
        const wake = (near: (p: Part) => boolean) => parts.forEach((p) => near(p) && p.el.removeAttribute("data-left-out"));
        // (told of a scroll before it's drawn, so a jump finds its part there already)
        const onScroll = () => {
            const y = pageY();
            wake((p) => gap(p, y) < NEAR);
            later();
        };
        // another width, another height: all of it is laid out again, as ever
        let width = window.innerWidth;
        const onResize = () => {
            if (window.innerWidth !== width) wake(() => true);
            width = window.innerWidth;
            later();
        };
        const all = () => wake(() => true);
        later();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onResize);
        window.addEventListener("beforeprint", all);
        return () => {
            window.clearTimeout(still);
            all();
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onResize);
            window.removeEventListener("beforeprint", all);
        };
    }, []);
    return null;
}
