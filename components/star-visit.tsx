"use client";
import { useEffect } from "react";
import { hasFed, visitStar } from "@/lib/feed-star";

// Every page: someone who has stayed a few seconds is a visitor, and feeds the star (app/star).
const AFTER_MS = 6000;

export function StarVisit() {
    useEffect(() => {
        const id = window.setTimeout(() => void (hasFed() || visitStar()), AFTER_MS);
        return () => window.clearTimeout(id);
    }, []);
    return null;
}
