import type { Metadata } from "next";
import "../experiments.css";
import { Bugs } from "./bugs";

const description = "Bugs Miit Daga fixed in NestJS, SciPy and haystack, small enough to run in your browser. Run into each one, then switch the fix on.";

export const metadata: Metadata = {
    title: "Meet the bugs I fixed",
    description,
    alternates: { canonical: "/bugs" },
    openGraph: { type: "website", url: "/bugs", siteName: "Miit Daga", title: "Meet the bugs I fixed · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Meet the bugs I fixed · Miit Daga", description },
};

export default function BugsPage() {
    return (
        <main>
            <Bugs />
        </main>
    );
}
