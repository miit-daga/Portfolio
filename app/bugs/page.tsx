import type { Metadata } from "next";
import "../experiments.css";
import { Bugs } from "./bugs";

const description = "Bugs Miit Daga fixed in Mongoose, NestJS, SciPy and haystack, and a check he added to typescript-eslint, small enough to run in your browser.";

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
