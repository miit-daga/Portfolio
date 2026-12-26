import type { Metadata } from "next";
import "../experiments.css";
import { Dig } from "./dig";

const description = "Dig straight down from your own town: past the deepest mine and the deepest hole, through glowing rock and liquid iron, to the middle of the Earth and out the other side.";

export const metadata: Metadata = {
    title: "Dig straight down, through the Earth",
    description,
    alternates: { canonical: "/dig" },
    openGraph: { type: "website", url: "/dig", siteName: "Miit Daga", title: "Dig straight down, through the Earth · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Dig straight down, through the Earth · Miit Daga", description },
};

export default function DigPage() {
    return (
        <main>
            <Dig />
        </main>
    );
}
