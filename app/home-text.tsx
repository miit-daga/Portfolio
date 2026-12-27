import Link from "next/link";
import { EXPERIMENTS } from "@/constants/experiments";
import { FACTS, type SectionId } from "@/lib/mission-control/knowledge";

// The home page in plain words, in the page as it's sent. The page itself is built by its
// scripts, behind the entry screen; where they don't run (a browser with them off, and
// much of what reads pages for search, previews and answers), this is the page. Where
// they do, it's never shown: globals.css.

const PARTS: { id: SectionId; title: string; more?: { href: string; label: string } }[] = [
    { id: "about-me", title: "Miit Daga, Software Development Engineer", more: { href: "/brief", label: "The one-page version" } },
    { id: "workex", title: "Work experience", more: { href: "/resume", label: "The resume" } },
    { id: "skills-achievements", title: "Skills and achievements" },
    { id: "projects", title: "Projects", more: { href: "/quick-seed", label: "Try Quick Seed in the browser" } },
    { id: "publications", title: "Publications and patents" },
    { id: "education", title: "Education" },
    { id: "contact", title: "Contact" },
];
const PAGES = [
    { href: "/bugs", title: "Meet the bugs I fixed" },
    { href: "/log", title: "Engineering log" },
    { href: "/status", title: "Mission status" },
    { href: "/arcade", title: "Crew arcade" },
    { href: "/isro", title: "India in space" },
    { href: "/time-machine", title: "Time machine" },
    { href: "/terminal", title: "Terminal" },
];
// (one is about the cards on the page as it's built, which aren't here)
const HERE = FACTS.filter((f) => !f.text.startsWith("Four of the highlighted papers"));

export function HomeText() {
    return (
        <div data-plain className="mx-auto max-w-3xl px-5 py-12 text-neutral-200">
            <noscript>
                <style>{"[data-enter-screen] { display: none !important; }"}</style>
            </noscript>
            {PARTS.map(({ id, title, more }) => (
                <section key={id} className="mb-10">
                    <h2 className="font-display text-2xl font-bold text-white">{title}</h2>
                    {HERE.filter((f) => f.section === id).map((f) => (
                        <p key={f.text} className="mt-3 leading-relaxed">
                            {f.text}
                        </p>
                    ))}
                    {more && (
                        <p className="mt-3">
                            <Link href={more.href} prefetch={false}>
                                {more.label}
                            </Link>
                        </p>
                    )}
                </section>
            ))}
            <nav aria-label="Pages">
                <h2 className="font-display text-2xl font-bold text-white">More on this site</h2>
                <ul>
                    {[...PAGES, ...EXPERIMENTS].map((p) => (
                        <li key={p.href}>
                            <Link href={p.href} prefetch={false}>
                                {p.title}
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>
        </div>
    );
}
