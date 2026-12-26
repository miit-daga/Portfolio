import type { Metadata } from "next";
import "../experiments.css";
import { Journey } from "./journey";

const description = "The real trip this page made to you, over the Earth as it is this minute: which city it came from, how long it took, and how long light alone would need.";

export const metadata: Metadata = {
    title: "How this page reached you",
    description,
    alternates: { canonical: "/journey" },
    openGraph: { type: "website", url: "/journey", siteName: "Miit Daga", title: "How this page reached you · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "How this page reached you · Miit Daga", description },
};

export default function JourneyPage() {
    return (
        <main>
            <Journey />
        </main>
    );
}
