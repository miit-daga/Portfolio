import type { Metadata } from "next";
import "../experiments.css";
import { Up } from "./up";

const description = "Rise from your own town over its real streets, past planes, the edge of space and the space station, as far as the Moon.";

export const metadata: Metadata = {
    title: "Go straight up",
    description,
    alternates: { canonical: "/up" },
    openGraph: { type: "website", url: "/up", siteName: "Miit Daga", title: "Go straight up · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Go straight up · Miit Daga", description },
};

export default function UpPage() {
    return (
        <main>
            <Up />
        </main>
    );
}
