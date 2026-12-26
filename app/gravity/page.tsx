import type { Metadata } from "next";
import "../experiments.css";
import { Gravity } from "./gravity";

const description = "Open this page in two windows and drag them together: each is a star, and they pull on each other's planets across the screen, until they make a black hole.";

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
