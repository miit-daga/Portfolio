/**
 * Where the desk (desk.tsx) stands: in the Cupola, the International Space Station's
 * window on the Earth, with a Cygnus cargo craft docked outside. A photograph taken
 * aboard (NASA, iss049e042840, 23 October 2016), a little larger than the page: on
 * the way in (arrival.tsx) it's seen from further back. Dimmer while the display sleeps.
 */
export function Cupola({ asleep }: { asleep: boolean }) {
    return (
        <div aria-hidden data-desk-room className="pointer-events-none absolute inset-0 [clip-path:inset(-6%)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src="/backdrops/cupola.webp"
                alt=""
                draggable={false}
                fetchPriority="high"
                className={`absolute left-1/2 top-1/2 h-[max(112vh,74.6vw)] w-[max(112vw,168.3vh)] max-w-none -translate-x-1/2 -translate-y-1/2 transition-[filter] duration-1000 ${asleep ? "brightness-[0.35]" : "brightness-[0.82]"}`}
            />
            {/* darker toward the top, for the page's name and buttons */}
            <div className="absolute -inset-[6%] bg-gradient-to-b from-black/90 via-black/40 via-[17%] to-transparent to-[32%]" />
        </div>
    );
}
