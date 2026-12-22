"use client";
import { useEffect, useState } from "react";

/** Whether a media query matches; false until the page has started. */
export function useMedia(query: string) {
    const [on, setOn] = useState(false);
    useEffect(() => {
        const mq = window.matchMedia(query);
        const look = () => setOn(mq.matches);
        look();
        mq.addEventListener("change", look);
        return () => mq.removeEventListener("change", look);
    }, [query]);
    return on;
}
