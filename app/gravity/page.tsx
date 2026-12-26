import type { Metadata } from "next";
import "../experiments.css";
import { Gravity } from "./gravity";

const description = "Drag one star onto another. They pull on each other's planets and dust until they touch, and make a black hole. It works between two browser windows, too.";

export const metadata: Metadata = {
    title: "Two stars, one gravity",
    description,
    alternates: { canonical: "/gravity" },
    openGraph: { type: "website", url: "/gravity", siteName: "Miit Daga", title: "Two stars, one gravity · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Two stars, one gravity · Miit Daga", description },
};

export default function GravityPage() {
    return (
        <main>
            <Gravity />
        </main>
    );
}
