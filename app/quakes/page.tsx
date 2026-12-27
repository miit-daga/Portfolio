import type { Metadata } from "next";
import "../experiments.css";
import { Quakes } from "./quakes";

const description = "Every earthquake of the last 24 hours, live on a globe. Press one to see its waves cross the Earth, and to feel how big it was.";

export const metadata: Metadata = {
    title: "The Earth shook today",
    description,
    alternates: { canonical: "/quakes" },
    openGraph: { type: "website", url: "/quakes", siteName: "Miit Daga", title: "The Earth shook today · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "The Earth shook today · Miit Daga", description },
};

export default function QuakesPage() {
    return (
        <main>
            <Quakes />
        </main>
    );
}
