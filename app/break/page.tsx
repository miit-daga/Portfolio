import type { Metadata } from "next";
import "../experiments.css";
import { BreakIt } from "./break";

const description = "A busy website's machinery, made small and working. Switch off a server, the cache or the database, and watch what the rest does about it. Or be there when tickets go on sale.";

export const metadata: Metadata = {
    title: "Break my server",
    description,
    alternates: { canonical: "/break" },
    openGraph: { type: "website", url: "/break", siteName: "Miit Daga", title: "Break my server · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Break my server · Miit Daga", description },
};

export default function BreakPage() {
    return (
        <main>
            <BreakIt />
        </main>
    );
}
