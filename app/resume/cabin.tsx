// Where the resume's computer stands: the flight deck of Space Shuttle Atlantis, in
// orbit, the Earth in its windows (and, in the two lower ones, the Hubble telescope's
// solar panels: the crew had come to repair it). A photograph taken aboard (NASA,
// s125e007768, 15 May 2009). On a first visit the page opens with the launch
// (launch.ts), whose sky goes past in the windows: it finds these parts by their
// data-arrive.

// The windows' outlines, traced on the photograph (hundredths of its width and height)
const WINDOWS = [
    "4.5 0 40.2 0 41 10.3 42.7 20.7 42.5 24.8 40 27.4 36 28.9 30 29.8 20 31 16 30 12.5 25.8 9 17.6 6 7.2",
    "67.2 0 66.3 10.3 65.3 21.7 66 24.8 68.5 26.9 78 28.7 86 29.4 90 28.9 94 26.3 97 21.7 99.5 14.5 100 12.4 100 0",
    "36 59.7 40 59.6 41 60.4 41.2 64 40.6 73.3 39.6 78 38 80 25.5 80 25.5 77.5 20 77 19.8 70.2 20.5 66 23 63.5 27 61.5",
    "67 60 68.5 59.2 80 61.5 84 62.5 87.5 65 89 68.2 89.5 72.3 87.5 75 87 80 69.5 80 68 76.4 67 68.2",
];
const GLASS = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">${WINDOWS.map((w) => `<polygon points="${w}" stroke="#000" stroke-width=".5" stroke-linejoin="round"/>`).join("")}</svg>`,
)}")`;

export function Cabin() {
    return (
        <div aria-hidden data-arrive="cabin" className="pointer-events-none fixed inset-0 overflow-hidden bg-[#050608]">
            {/* (a little over the window's size, so the launch can shake it) */}
            <div data-arrive="shell" className="absolute -top-[1vh] left-1/2 h-[max(103vh,68.1vw)] w-[max(156vh,103vw)] -translate-x-1/2">
                <picture>
                    <source media="(max-width: 767px)" srcSet="/backdrops/atlantis-small.webp" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/backdrops/atlantis.webp" alt="" fetchPriority="high" data-arrive="picture" className="absolute inset-0 h-full w-full brightness-[0.82]" />
                </picture>
                <div data-arrive="outside" className="absolute inset-0 overflow-hidden" style={{ maskImage: GLASS, WebkitMaskImage: GLASS, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" }} />
            </div>
            {/* darker at the top, for the page's name and buttons */}
            <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-black/90 via-black/55 to-transparent" />
        </div>
    );
}
