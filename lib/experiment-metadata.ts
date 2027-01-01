import type { Metadata } from "next";

/**
 * An experiment page's head: what search results say of it, and what's shown when it's shared
 * (the picture is opengraph-image.jpg, beside the page). `shared` is the title it's shared
 * under, where that isn't the page's own.
 */
export function experimentMetadata(path: string, title: string, description: string, shared = title): Metadata {
    const card = { title: `${shared} · Miit Daga`, description };
    return {
        title,
        description,
        alternates: { canonical: path },
        openGraph: { type: "website", url: path, siteName: "Miit Daga", ...card },
        twitter: { card: "summary_large_image", creator: "@miit_daga", ...card },
    };
}
