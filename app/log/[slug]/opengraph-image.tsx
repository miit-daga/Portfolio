import { ImageResponse } from "next/og";
import { POSTS } from "../posts";

// An article's preview, where its link is shared (1200 x 630): what it solves, and what it's about

export const alt = "An article from Miit Daga's engineering log";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const post = POSTS.find((p) => p.slug === slug);
    return new ImageResponse(
        (
            <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", background: "#050608", color: "#fff" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                    <div style={{ fontSize: 76, lineHeight: 1.08, letterSpacing: -2.5, maxWidth: 1000 }}>{post?.found ?? "Engineering log"}</div>
                    <div style={{ fontSize: 30, lineHeight: 1.4, marginTop: 30, color: "#a3a3a3", maxWidth: 980 }}>{post?.summary ?? ""}</div>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, borderTop: "1px solid #2a2d33", paddingTop: 28 }}>
                    <div>Miit Daga</div>
                    <div style={{ color: "#5eead4" }}>miitdaga.in/log</div>
                </div>
            </div>
        ),
        size,
    );
}
