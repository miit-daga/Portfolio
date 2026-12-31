import Link from "next/link";
import type { ReactNode } from "react";

// The top of a page that's read: the way back, a large title, and a line on what it is.

export function PageHead({ title, back = { href: "/", name: "Miit Daga" }, children }: { title: string; back?: { href: string; name: string }; children?: ReactNode }) {
    return (
        <header>
            <Link href={back.href} className="text-sm text-neutral-300 transition-colors hover:text-white">
                ← {back.name}
            </Link>
            <h1 className="font-display mt-10 max-w-4xl text-4xl font-bold leading-[1.05] tracking-tight text-white md:text-6xl">{title}</h1>
            {children && <div className="mt-5 max-w-2xl text-base leading-relaxed text-neutral-300 md:text-lg">{children}</div>}
        </header>
    );
}
