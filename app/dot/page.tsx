import type { Metadata } from "next";
import "../experiments.css";
import { InsideADot } from "./dot";

const description = "Zoom into a single dot of your own screen: past its three lamps, a hair, blood cells, bacteria and a virus, to atoms, and what's inside one.";

export const metadata: Metadata = {
    title: "Inside one dot of your screen",
    description,
    alternates: { canonical: "/dot" },
    openGraph: { type: "website", url: "/dot", siteName: "Miit Daga", title: "Inside one dot of your screen · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Inside one dot of your screen · Miit Daga", description },
};

export default function DotPage() {
    return (
        <main>
            <InsideADot />
        </main>
    );
}
