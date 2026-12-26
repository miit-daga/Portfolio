import type { Metadata } from "next";
import "../experiments.css";
import { Future } from "./future";

const description = "Drag time forward, from today to the last star: what's coming for the Earth and the Sun, and what will be left of this site.";

export const metadata: Metadata = {
    title: "This site, in the far future",
    description,
    alternates: { canonical: "/future" },
    openGraph: { type: "website", url: "/future", siteName: "Miit Daga", title: "This site, in the far future · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "This site, in the far future · Miit Daga", description },
};

export default function FuturePage() {
    return (
        <main>
            <Future />
        </main>
    );
}
