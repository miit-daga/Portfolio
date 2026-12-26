import type { Metadata } from "next";
import "../experiments.css";
import { VisitorsStar } from "./star";

const description = "Everyone who visits this site feeds one star. It grows with every visitor, and if nobody comes for three days, it dies, and the next visitor lights another.";

export const metadata: Metadata = {
    title: "Kept alive by visitors",
    description,
    alternates: { canonical: "/star" },
    openGraph: { type: "website", url: "/star", siteName: "Miit Daga", title: "A star kept alive by visitors · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "A star kept alive by visitors · Miit Daga", description },
};

export default function StarPage() {
    return (
        <main className="min-h-dvh overflow-x-clip bg-black text-white">
            <VisitorsStar />
        </main>
    );
}
