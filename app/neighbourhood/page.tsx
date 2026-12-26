import type { Metadata } from "next";
import "../experiments.css";
import { Neighbourhood } from "./neighbourhood";

const description = "The solar system laid out to scale over your own streets: make the Sun a football, and see which corner the Earth would be on, and how far you'd walk to Neptune.";

export const metadata: Metadata = {
    title: "The solar system in your neighbourhood",
    description,
    alternates: { canonical: "/neighbourhood" },
    openGraph: { type: "website", url: "/neighbourhood", siteName: "Miit Daga", title: "The solar system in your neighbourhood · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "The solar system in your neighbourhood · Miit Daga", description },
};

export default function NeighbourhoodPage() {
    return (
        <main>
            <Neighbourhood />
        </main>
    );
}
