import type { Metadata } from "next";
import "../experiments.css";
import { Password } from "./password";

const description = "Type a password like yours, and see what gives it away and how soon it would be guessed. It never leaves the page.";

export const metadata: Metadata = {
    title: "How long would your password last?",
    description,
    alternates: { canonical: "/password" },
    openGraph: { type: "website", url: "/password", siteName: "Miit Daga", title: "How long would your password last? · Miit Daga", description },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "How long would your password last? · Miit Daga", description },
};

export default function PasswordPage() {
    return (
        <main>
            <Password />
        </main>
    );
}
