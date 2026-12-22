"use client";
import { useEffect } from "react";
import { trackEvent } from "@/lib/track";

// Counts the clicks that say whether the site is doing its job: the resume, an
// email, a profile, a project, a paper. One listener for every page, reading where
// the pressed link goes, so new links count by themselves. Read at /stats. (What
// goes there without a link, the command menu for one, calls trackEvent itself.)

/** Which page, in a word: "home", "brief", "resume"... */
export const pageName = () => window.location.pathname.split("/")[1] || "home";

const word = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);

function count(href: string) {
    const from = pageName();
    if (href.startsWith("mailto:")) return trackEvent("email_click", { from });
    let url: URL;
    try {
        url = new URL(href);
    } catch {
        return;
    }
    const host = url.hostname.replace(/^www\./, "");
    const path = url.pathname.split("/").filter(Boolean);
    if (host === "drive.google.com" && url.searchParams.get("export") === "download") return trackEvent("resume_download", { from });
    if (url.origin === window.location.origin) {
        if (url.pathname === "/resume" && from !== "resume") trackEvent("resume_open", { from });
        if (url.pathname === "/brief") trackEvent("brief_link", { from });
        return;
    }
    if (host === "doi.org") return trackEvent("paper_link", { paper: word(path.slice(1).join("/")) });
    if (host === "linkedin.com") return trackEvent("profile_link", { to: "linkedin" });
    if (host === "orcid.org") return trackEvent("profile_link", { to: "orcid" });
    if (host === "github.com" && path.length === 1) return trackEvent("profile_link", { to: "github" });
    if (host === "github.com" && path.length > 1) return trackEvent("project_link", { project: word(path[1]) });
    if (host === "npmjs.com") return trackEvent("project_link", { project: word(path[path.length - 1] ?? "npm") });
}

export function ClickCounter() {
    useEffect(() => {
        const onClick = (e: MouseEvent) => {
            // (the middle button opens a new tab; the right one only a menu)
            if (e.type === "auxclick" && e.button !== 1) return;
            const a = (e.target as Element | null)?.closest?.("a[href]");
            if (a instanceof HTMLAnchorElement) count(a.href);
        };
        // (capture: some cards stop their clicks from travelling up)
        window.addEventListener("click", onClick, true);
        window.addEventListener("auxclick", onClick, true);
        return () => {
            window.removeEventListener("click", onClick, true);
            window.removeEventListener("auxclick", onClick, true);
        };
    }, []);
    return null;
}
