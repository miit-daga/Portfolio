import { IconGitMerge } from "@tabler/icons-react";
import { UPSTREAM } from "@/constants/upstream";

/** Under the featured projects: fixes merged into other people's (constants/upstream.ts). */
export function MergedUpstream() {
    return (
        <section aria-labelledby="merged-upstream" className="px-2 pb-8 pt-4">
            <h3 id="merged-upstream" data-sky-avoid className="font-display text-xl font-bold text-white">Merged upstream</h3>
            <p data-sky-avoid className="mt-1 text-sm text-neutral-300">Fixes of mine that are now part of other people&apos;s projects.</p>
            <ul className="mt-5 grid gap-4 md:grid-cols-3">
                {UPSTREAM.map((u) => (
                    <li key={u.pr}>
                        <a
                            href={u.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex h-full flex-col rounded-2xl border border-white/10 bg-neutral-950/85 p-5 transition-colors duration-200 hover:border-[rgba(var(--accent-rgb),0.55)] hover:bg-neutral-950/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(var(--accent-rgb),0.8)]"
                        >
                            <span className="flex items-center justify-between gap-3">
                                <span className="font-display text-lg font-bold text-white">{u.project}</span>
                                <span className="inline-flex items-center gap-1 font-mono text-xs text-neutral-300 underline decoration-white/25 underline-offset-4 group-hover:decoration-[rgb(var(--accent-rgb))]">
                                    <IconGitMerge className="h-4 w-4 text-[rgb(var(--accent-rgb))]" stroke={1.8} aria-hidden />#{u.pr}
                                </span>
                            </span>
                            <span className="mt-0.5 text-sm text-neutral-400">{u.about}</span>
                            <span className="mt-3 text-sm leading-relaxed text-neutral-200">{u.fix}</span>
                            <span className="mt-auto pt-4 text-xs text-neutral-400">{u.when}</span>
                        </a>
                    </li>
                ))}
            </ul>
        </section>
    );
}
