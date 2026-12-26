import type { Metadata } from "next";
import { Cabin } from "./cabin";
import { CloseButton } from "./close-button";
import { ReadButton } from "./read-view";
import { RetroComputer } from "./retro-computer";
import { Arrival } from "@/components/ui/arrival";
import { arrivingScript } from "@/lib/arriving";
import { RESUME_DOWNLOAD_URL, RESUME_DRIVE_URL, RESUME_PREVIEW_URL } from "@/lib/resume";

export const metadata: Metadata = {
    title: "Resume",
    description: "Resume of Miit Daga, Software Development Engineer and team lead in Kolkata: Python, FastAPI, Node.js, PostgreSQL, AWS and Google Cloud, 13 papers and a patent.",
    alternates: { canonical: "/resume" },
    // (the share picture is opengraph-image.jpg, beside this file)
    openGraph: {
        type: "website",
        url: "/resume",
        siteName: "Miit Daga",
        title: "Miit Daga · Resume",
        description: "Resume of Miit Daga, Software Development Engineer: B.Tech IT at VIT, 13 Scopus-indexed papers and a patent.",
    },
    twitter: {
        card: "summary_large_image",
        creator: "@miit_daga",
        title: "Miit Daga · Resume",
        description: "Resume of Miit Daga, Software Development Engineer.",
    },
};

// The resume on the site itself: the Drive file in an embedded preview, with
// download and Drive links, instead of sending visitors off to Drive. It is
// shown on a beige 1980s computer aboard Space Shuttle Atlantis (retro-computer.tsx, cabin.tsx),
// drawn from the Drive file itself (/api/resume-pdf), so updating the file in
// Drive updates the page.

export default function ResumePage() {
    return (
        <main className="flex min-h-dvh flex-col overflow-x-clip bg-black text-white">
            {/* it opens with the launch (components/ui/arrival.tsx) */}
            <script dangerouslySetInnerHTML={{ __html: arrivingScript("resume") }} />
            <Cabin />

            <header data-arrive="header" className="relative z-10 mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-4 pb-4 pt-6 md:px-6">
                <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-teal-300/80">Crew record</p>
                    <h1 className="font-display text-2xl font-bold tracking-tight md:text-3xl">Miit Daga · Resume</h1>
                    <p className="mt-0.5 hidden text-[13px] text-neutral-200 md:block">Aboard Space Shuttle Atlantis <span className="text-neutral-400">· photo: NASA</span></p>
                </div>
                <nav className="flex flex-wrap items-center gap-2">
                    <a
                        href={RESUME_DOWNLOAD_URL}
                        className="inline-flex items-center gap-2 rounded-full bg-teal-400 px-4 py-2 text-sm font-semibold text-neutral-950 transition-colors hover:bg-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-200"
                    >
                        Download PDF
                    </a>
                    {/* on a phone the printed page is too small to read: the same words as text */}
                    <ReadButton className="inline-flex items-center rounded-full border border-teal-300/50 bg-teal-400/10 px-4 py-2 text-sm font-semibold text-teal-100 lg:hidden" />
                    <a
                        href={RESUME_DRIVE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-4 py-2 text-sm text-neutral-200 transition-colors hover:border-white/30 hover:text-white"
                    >
                        Open in Drive ↗
                    </a>
                    <CloseButton className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-4 py-2 text-sm text-neutral-200 transition-colors hover:border-white/30 hover:text-white" />
                </nav>
            </header>

            <section data-arrive="computer" className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col px-3 pb-6 sm:px-4 md:px-6">
                <RetroComputer pdf="/api/resume-pdf" fallback={RESUME_PREVIEW_URL} download={RESUME_DOWNLOAD_URL} />
            </section>
            <Arrival page="resume" />
        </main>
    );
}
