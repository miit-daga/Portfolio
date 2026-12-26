import type { Metadata } from "next";
import "../experiments.css";
import { EclipseOver } from "./eclipse";

const description = "The next solar and lunar eclipses over your own town: the dates, how much goes dark, and how each will look minute by minute from where you are.";

export const metadata: Metadata = {
    title: "The next solar and lunar eclipse over your town",
    description,
    alternates: { canonical: "/eclipse" },
    openGraph: { type: "website", url: "/eclipse", siteName: "Miit Daga", title: "The next eclipse over you · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "The next eclipse over you · Miit Daga", description },
};

export default function EclipsePage() {
    return (
        <main>
            <EclipseOver />
        </main>
    );
}
