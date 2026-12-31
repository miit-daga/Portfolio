"use client";
import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import { since, type Shipped } from "@/lib/shipped";

// Under About: the newest change to this site, and how long ago it was, from its
// own commits (/api/last-shipped). Its place is kept while it's on its way, and
// stays empty if it can't be had.

export function LastShipped() {
    const ref = useRef<HTMLParagraphElement>(null);
    const near = useInView(ref, { once: true, margin: "600px" });
    const [last, setLast] = useState<Shipped | null>(null);
    useEffect(() => {
        if (!near) return;
        fetch("/api/last-shipped")
            .then((r) => (r.ok ? r.json() : null))
            .then(setLast)
            .catch(() => {});
    }, [near]);
    return (
        <p ref={ref} data-sky-avoid className={`min-h-[58px] max-w-xl text-balance text-center text-base leading-relaxed text-neutral-400 transition-opacity duration-500 ${last ? "" : "opacity-0"}`}>
            {last && (
                <>
                    <span className="block text-sm">Last thing I shipped, {since(last.at)}</span>
                    <a href={last.url} target="_blank" rel="noopener noreferrer" className="font-medium text-neutral-100 underline decoration-sky-300/40 underline-offset-4 transition-colors hover:decoration-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
                        {last.what}
                    </a>
                </>
            )}
        </p>
    );
}
