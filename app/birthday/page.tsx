import type { Metadata } from "next";
import "../experiments.css";
import { Birthday } from "./birthday";

const description = "See the real sky over your town the moment you were born, and find your birthday star: the one whose light set out about then, and is arriving now.";

export const metadata: Metadata = {
    title: "The sky the night you were born",
    description,
    alternates: { canonical: "/birthday" },
    openGraph: { type: "website", url: "/birthday", siteName: "Miit Daga", title: "The sky the night you were born · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "The sky the night you were born · Miit Daga", description },
};

export default function BirthdayPage() {
    return (
        <main>
            <Birthday />
        </main>
    );
}
