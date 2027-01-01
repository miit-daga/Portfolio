import type { Metadata } from "next";
import Link from "next/link";
import { RESUME_DOWNLOAD_URL } from "@/lib/resume";

export const metadata: Metadata = {
    title: "In brief",
    description: "Miit Daga on one page: Software Development Engineer and team lead, three projects, the numbers, resume and email.",
    alternates: { canonical: "/brief" },
    // (setting either replaces the site's own whole, so the picture is named again)
    openGraph: { url: "/brief", title: "Miit Daga, in brief", description: "Software Development Engineer, Team Lead. Three projects, the numbers, resume and email, on one page.", images: ["/opengraph-image.jpg"] },
    twitter: { card: "summary_large_image", creator: "@miit_daga", title: "Miit Daga, in brief", description: "Software Development Engineer, Team Lead. Three projects, the numbers, resume and email, on one page.", images: ["/opengraph-image.jpg"] },
};

// The whole site on one screen, for someone with a minute: no entry screen, no
// animation, nothing to load. Linked from the entry screen, the footer and the
// command menu; the link to put in an application. Keep it in step with the
// resume (experience, projects) and Stats (papers).

const EMAIL = "miitcodes27@gmail.com";

const NUMBERS = [
    { value: "6 min → 30 s", label: "a Tata Power data pipeline, after my work on it" },
    { value: "2nd of 75", label: "teams at the Synapse Hackathon, 2025" },
    { value: "13 papers", label: "peer reviewed, 10 as first author" },
];

const WORK = [
    { role: "Software Development Engineer, Team Lead", where: "Talendy Holdings (via Tech Japan Lab)", when: "Jun 2026 to now" },
    { role: "Full Stack Engineering Intern", where: "Akatsuki AI Technologies", when: "Oct 2025 to May 2026" },
    { role: "Project Intern", where: "Tata Power", when: "May to Jul 2025" },
];

const PROJECTS = [
    { name: "Quick Seed", line: "An npm tool that fills a development database with realistic, connected data. PostgreSQL, MySQL, SQLite, Prisma and Drizzle.", href: "https://github.com/miit-daga/quick-seed", tryIt: "/quick-seed" },
    { name: "FlowSquire", line: "An npm tool that sorts files on your computer by rules: invoices, screenshots, downloads.", href: "https://github.com/miit-daga/flowsquire" },
    { name: "FitAI", line: "A fitness dashboard on AWS with an assistant that answers from your own Fitbit data. Built in a team.", href: "https://github.com/miit-daga/FitAI-backend" },
];

const H = ({ children }: { children: React.ReactNode }) => <h2 className="font-display text-lg font-bold text-white">{children}</h2>;
const link = "rounded-sm underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300";

export default function BriefPage() {
    return (
        <main className="min-h-dvh bg-[#07080c] text-neutral-200 lg:flex lg:items-center">
            <div className="mx-auto w-full max-w-5xl px-5 py-10 md:px-8 lg:py-5">
                <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                    <div>
                        <h1 className="font-display text-5xl font-bold tracking-tight text-white md:text-6xl">Miit Daga</h1>
                        <p className="mt-2 text-lg font-medium text-teal-200 md:text-xl">Software Development Engineer, Team Lead</p>
                        <p className="mt-3 max-w-xl text-base leading-relaxed text-neutral-300">
                            I lead a team on multiple client projects and still write the code. Mostly backend: Python and FastAPI, Node.js, PostgreSQL, AWS and Google Cloud. Based in Kolkata, working remotely.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3 md:flex-col md:items-stretch md:text-center">
                        <a href={RESUME_DOWNLOAD_URL} className="rounded-full bg-teal-300 px-6 py-2.5 text-base font-semibold text-neutral-950 transition-colors hover:bg-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                            Download resume
                        </a>
                        <a href={`mailto:${EMAIL}`} className="rounded-full border border-white/25 px-6 py-2.5 text-base font-medium text-white transition-colors hover:border-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                            Email me
                        </a>
                    </div>
                </header>

                <dl className="mt-8 grid gap-x-8 gap-y-4 border-y border-white/10 py-5 sm:grid-cols-3">
                    {NUMBERS.map((n) => (
                        <div key={n.value} className="flex flex-col-reverse justify-end">
                            <dt className="text-sm leading-snug text-neutral-400">{n.label}</dt>
                            <dd className="font-display text-2xl font-bold text-white">{n.value}</dd>
                        </div>
                    ))}
                </dl>

                <div className="mt-5 grid gap-x-12 gap-y-8 lg:grid-cols-2">
                    <section>
                        <H>Projects</H>
                        <ul className="mt-3 space-y-3.5">
                            {PROJECTS.map((p) => (
                                <li key={p.name} className="text-[15px] leading-snug text-neutral-300">
                                    <a href={p.href} target="_blank" rel="noopener noreferrer" className={`font-semibold text-white ${link}`}>
                                        {p.name}
                                    </a>
                                    {"tryIt" in p && p.tryIt && <Link href={p.tryIt} className={`ml-3 text-teal-200 ${link}`}>Try it in your browser</Link>}
                                    <span className="mt-0.5 block">{p.line}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                    <section>
                        <H>Experience</H>
                        <ul className="mt-3 space-y-3.5">
                            {WORK.map((w) => (
                                <li key={w.where} className="text-[15px] leading-snug">
                                    <span className="block font-semibold text-white">{w.role}</span>
                                    <span className="mt-0.5 block text-neutral-300">
                                        {w.where} <span className="text-neutral-400">· {w.when}</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-4 text-[15px] leading-snug text-neutral-300">B.Tech in Information Technology, VIT Vellore, CGPA 9.22. AWS Certified Cloud Practitioner.</p>
                        <p className="mt-2 text-[15px] leading-snug text-neutral-300">
                            Merged into <a href="https://github.com/typescript-eslint/typescript-eslint/pull/13419" target="_blank" rel="noopener noreferrer" className={`font-semibold text-white ${link}`}>typescript-eslint</a>, <a href="https://github.com/Automattic/mongoose/pull/16973" target="_blank" rel="noopener noreferrer" className={`font-semibold text-white ${link}`}>Mongoose</a>, <a href="https://github.com/encode/django-rest-framework/pull/10179" target="_blank" rel="noopener noreferrer" className={`font-semibold text-white ${link}`}>Django REST</a>, <a href="https://github.com/nestjs/nest/pulls?q=is%3Apr+is%3Amerged+author%3Amiit-daga" target="_blank" rel="noopener noreferrer" className={`font-semibold text-white ${link}`}>NestJS</a>.
                        </p>
                    </section>
                </div>

                <footer className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-[15px] text-neutral-300">
                    <a className={link} href={`mailto:${EMAIL}`}>{EMAIL}</a>
                    <a className={link} href="https://github.com/miit-daga" target="_blank" rel="noopener noreferrer">GitHub</a>
                    <a className={link} href="https://www.linkedin.com/in/miit-daga" target="_blank" rel="noopener noreferrer">LinkedIn</a>
                    <a className={link} href="https://orcid.org/0009-0005-4629-458X" target="_blank" rel="noopener noreferrer">All papers</a>
                    <a className={link} href="/bugs">Bugs I fixed</a>
                    <Link className={`${link} md:ml-auto`} href="/">See the full site, planets and all</Link>
                </footer>
            </div>
        </main>
    );
}
