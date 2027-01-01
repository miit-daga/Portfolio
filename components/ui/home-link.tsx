/** The way back from an experiment page: a plain link, so the home page is loaded afresh. */
export function HomeLink({ className }: { className: string }) {
    return (
        // eslint-disable-next-line @next/next/no-html-link-for-pages
        <a href="/" className={className}>
            ← Miit Daga
        </a>
    );
}
