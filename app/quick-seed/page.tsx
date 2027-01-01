import type { Metadata } from "next";
import Link from "next/link";
import { Playground } from "./playground";

const description = "Fill a real SQLite database with realistic, connected data, right in your browser. The published Quick Seed package, no install and no server.";

export const metadata: Metadata = {
    title: "Try Quick Seed",
    description,
    alternates: { canonical: "/quick-seed" },
    // (setting either replaces the site's own whole, so the picture is named again)
    openGraph: { title: "Try Quick Seed in your browser", description, url: "/quick-seed", images: ["/opengraph-image.jpg"] },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Try Quick Seed in your browser", description, images: ["/opengraph-image.jpg"] },
};

const link = "rounded-sm underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300";

export default function QuickSeedPage() {
    return (
        <main className="min-h-dvh bg-[#07080c] text-neutral-200">
            <div className="mx-auto max-w-6xl px-4 pb-20 pt-7 md:px-8">
                <nav className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-neutral-300">
                    <Link href="/" className={link}>← miitdaga.in</Link>
                    <span className="flex gap-5">
                        <a href="https://github.com/miit-daga/quick-seed" target="_blank" rel="noopener noreferrer" className={link}>GitHub</a>
                        <a href="https://www.npmjs.com/package/@miit-daga/quick-seed" target="_blank" rel="noopener noreferrer" className={link}>npm</a>
                    </span>
                </nav>
                <h1 className="font-display mt-9 text-4xl font-bold tracking-tight text-white md:text-5xl">Try Quick Seed</h1>
                <p className="mt-3 max-w-2xl text-base leading-relaxed text-neutral-300 md:text-lg">
                    Describe your tables and it fills them with realistic data that fits together. This is the published package with a real SQLite database, both running in this tab. Nothing you type leaves it.
                </p>
                <Playground />
            </div>
        </main>
    );
}
