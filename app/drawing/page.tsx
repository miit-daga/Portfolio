import type { Metadata } from "next";
import "../experiments.css";
import { Drawing } from "./drawing";

const description = "One picture, drawn by everyone who visits: one line each, once a day. When the month ends it's framed, and a blank sheet goes up.";

export const metadata: Metadata = {
    title: "One picture, drawn by everyone",
    description,
    alternates: { canonical: "/drawing" },
    openGraph: { type: "website", url: "/drawing", siteName: "Miit Daga", title: "One picture, drawn by everyone · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "One picture, drawn by everyone · Miit Daga", description },
};

export default function DrawingPage() {
    return (
        <main className="relative isolate min-h-dvh overflow-x-clip bg-[#24211f] text-white">
            {/* the wall, lit from above */}
            <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(rgba(24,21,20,0.62),rgba(24,21,20,0.62)),url(/drawing/wall.webp)] bg-[length:auto,900px]" />
            <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[max(100dvh,900px)] bg-[radial-gradient(70%_80%_at_66%_12%,rgba(255,226,180,0.2),transparent_70%),linear-gradient(90deg,rgba(0,0,0,0.45),transparent_55%)] [mask-image:linear-gradient(#000_60%,transparent)]" />
            <Drawing />
        </main>
    );
}
