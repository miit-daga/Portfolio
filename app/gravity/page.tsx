import type { Metadata } from "next";
import "../experiments.css";
import { Gravity } from "./gravity";

const description = "Two stars and what goes round them. Drag one onto the other, or open the page in two windows and drag those together, until they make a black hole.";

export const metadata: Metadata = {
    title: "Two windows, one gravity",
    description,
    alternates: { canonical: "/gravity" },
    openGraph: { type: "website", url: "/gravity", siteName: "Miit Daga", title: "Two windows, one gravity · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Two windows, one gravity · Miit Daga", description },
};

export default function GravityPage() {
    return (
        <main>
            <Gravity />
        </main>
    );
}
