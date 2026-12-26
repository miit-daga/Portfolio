"use client";
import { useEffect } from "react";
import { visitStar } from "@/lib/feed-star";

// Every page: someone who has stayed a few seconds is a visitor, and feeds the star (app/star).
const AFTER_MS = 6000;

export function StarVisit() {
    useEffect(() => {
        const id = window.setTimeout(() => {
            try {
                if (localStorage.getItem("star-fed") === new Date().toISOString().slice(0, 10)) return;
            } catch {
                /* ask anyway */
            }
            void visitStar();
        }, AFTER_MS);
        return () => window.clearTimeout(id);
    }, []);
    return null;
}
