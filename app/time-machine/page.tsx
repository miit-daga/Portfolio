import type { Metadata } from "next";
import { TimeMachine } from "./time-machine";

export const metadata: Metadata = {
    title: "Time machine",
    description: "How this portfolio grew, from its first launch in March 2025 to today: every version, and the live old sites.",
    alternates: { canonical: "/time-machine" },
    // (setting either replaces the site's own whole, so the picture is named again)
    openGraph: { url: "/time-machine", title: "Time machine · Miit Daga", description: "How this portfolio grew, from its first launch in March 2025 to today.", images: ["/opengraph-image.jpg"] },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Time machine · Miit Daga", description: "How this portfolio grew, from its first launch in March 2025 to today.", images: ["/opengraph-image.jpg"] },
};

// The site's own history: a slider through its versions (./time-machine.tsx)
export default function TimeMachinePage() {
    return (
        <main className="min-h-dvh bg-black text-white">
            <TimeMachine />
        </main>
    );
}
