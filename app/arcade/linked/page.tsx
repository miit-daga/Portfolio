import type { Metadata, ResolvingMetadata } from "next";
import ArcadePage, { metadata as base } from "../page";
import { decodeChallenge, flyChallenge, nameOf } from "../challenge";

// The arcade as a challenge link opens it (/arcade?c=..., sent here by
// next.config.mjs, the address unchanged): the same page, made at each visit so
// the link can carry its own title and picture. Apart, so that /arcade itself
// is made once and comes at once
export default ArcadePage;

// A challenge link (?game=assist&c=...) gets its own title and picture, the
// friend's course and time (arcade/challenge-image), so the link itself makes
// the case in a chat; the shot is flown again to time it. Any other code gets
// the arcade's own (the share picture is opengraph-image.jpg, in the folder above)
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }, parent: ResolvingMetadata): Promise<Metadata> {
    const { c: code } = await searchParams;
    const c = typeof code === "string" ? decodeChallenge(code) : null;
    const flown = c ? flyChallenge(c) : null;
    // (the share pictures are files in the folder above: handed on, as naming
    // openGraph or twitter here would leave them behind)
    if (!c || !flown) {
        const above = await parent;
        return { ...base, openGraph: { ...base.openGraph, images: above.openGraph?.images }, twitter: { ...base.twitter, images: above.twitter?.images } };
    }
    const time = `${flown.flight.flight.toFixed(2)} s`;
    const title = `Beat ${time} · Gravity Assist challenge`;
    const description = `A friend reached ${nameOf(flown.level.bodies[flown.level.target])} in ${time} on ${flown.label}. Their course is in gold: can you beat their time?`;
    const image = { url: `/arcade/challenge-image?c=${code}`, width: 1200, height: 630, alt: `${flown.label}: a friend's course, and ${time} to beat` };
    return {
        ...base,
        title,
        description,
        openGraph: { ...base.openGraph, url: `/arcade?game=assist&c=${code}`, title, description, images: [image] },
        twitter: { ...base.twitter, title, description, images: [image.url] },
    };
}
