// What a phone shows while the page's code is on its way. Phones skip the entry
// screen (the script in app/layout.tsx), and until the hero's code arrived they had
// a black page. This is in the page as sent: the hero's words where the hero will
// put them, with its projector lit and waiting; they give way as it fades in.
// Its sizes follow components/Hero.tsx; shown only on html[data-phone] (globals.css).
export const HeroFirst = () => (
    <div data-hero-first aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-0 hidden h-dvh flex-col items-center justify-center gap-6 px-4 pb-24 pt-16 text-center font-bold text-white sm:gap-10 [@media(max-width:1023px)_and_(max-height:500px)]:!flex-row [@media(max-width:1023px)_and_(max-height:500px)]:!gap-8 [@media(max-width:1023px)_and_(max-height:500px)]:!py-0 [@media(max-width:767px)_and_(max-height:780px)]:pb-32">
        <div className="relative h-64 w-64 md:h-80 md:w-80 [@media(max-width:1023px)_and_(max-height:500px)]:!h-56 [@media(max-width:1023px)_and_(max-height:500px)]:!w-56 [@media(max-width:767px)_and_(max-height:600px)]:h-40 [@media(max-width:767px)_and_(max-height:600px)]:w-40 [@media(max-width:767px)_and_(min-height:601px)_and_(max-height:780px)]:h-52 [@media(max-width:767px)_and_(min-height:601px)_and_(max-height:780px)]:w-52">
            <div
                className="absolute -bottom-3 left-1/2 h-[92%] w-[78%] -translate-x-1/2 animate-pulse motion-reduce:animate-none"
                style={{
                    clipPath: "polygon(38% 100%, 62% 100%, 100% 0%, 0% 0%)",
                    background: "linear-gradient(to top, rgba(251,191,36,0.26), rgba(251,191,36,0.08) 55%, transparent 90%)",
                }}
            />
            <div className="absolute -bottom-4 left-1/2 h-3.5 w-[44%] -translate-x-1/2 rounded-[50%] border border-amber-200/60 shadow-[0_0_22px_rgba(251,191,36,0.45),inset_0_0_12px_rgba(251,191,36,0.35)]" />
        </div>
        <div className="flex flex-col items-center">
            <p data-name className="font-display text-6xl font-bold tracking-tight md:text-8xl">Miit Daga</p>
            {/* the typed line's place */}
            <p className="invisible mt-2 text-xl font-light md:text-2xl">Code</p>
            <p data-role className="mt-3 text-base font-medium text-neutral-200 max-[359px]:text-sm md:text-lg [@media(max-width:600px)_and_(max-height:500px)]:text-sm">Software Development Engineer, Team Lead</p>
            {/* the Kolkata pill's place */}
            <p className="invisible mt-5 border py-1 font-mono text-[11px] font-normal sm:text-xs">Kolkata</p>
        </div>
    </div>
);
