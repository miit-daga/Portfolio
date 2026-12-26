import type { Metadata } from "next";
import "../experiments.css";
import { Sky } from "./sky";

const description = "Hold your phone up to the sky and see what's there, right now, where you are: the planets, the stars and the Space Station, even by day.";

export const metadata: Metadata = {
    title: "Your phone is a telescope",
    description,
    alternates: { canonical: "/sky" },
    openGraph: { type: "website", url: "/sky", siteName: "Miit Daga", title: "Your phone is a telescope · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Your phone is a telescope · Miit Daga", description },
};

export default function SkyPage() {
    return (
        <main>
            <Sky />
        </main>
    );
}
