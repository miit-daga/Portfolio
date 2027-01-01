import { SECTIONS } from "@/constants/sections";
import { FALLBACK_USAGE, SKILL_USAGE } from "@/constants/skill-usage";

// The command menu's search of the home page itself, and where on it the visitor is.

export type Hit = { id: string; label: string; section: string; hint?: string; keywords: string[]; el: Element; after?: (el: Element) => void };

// Built from the page when the palette opens, so it always matches what is
// on screen (projects arrive from GitHub after load)
export function indexPage(): Hit[] {
    const hits: Hit[] = [];
    // Each piece of text on its own, joined by spaces: textContent runs
    // neighbouring labels together ("JournalScientific"), and a search that
    // matches at the start of words then never finds them
    const text = (el: Element | null | undefined) => {
        if (!el) return "";
        const parts: string[] = [];
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) parts.push(n.nodeValue || "");
        return parts.join(" ").replace(/\s+/g, " ").trim();
    };
    const add = (h: Omit<Hit, "id">) => hits.push({ ...h, id: `${h.section}:${h.label}:${hits.length}` });

    document.querySelectorAll("#workex [role=button]").forEach((card) => {
        const company = text(card.querySelector("h3"));
        if (!company) return;
        add({ label: company, section: "Work Experience", hint: text(card.querySelector("h3 + p")), keywords: [text(card)], el: card });
    });
    document.querySelectorAll("#education h3, #education p.font-display").forEach((el) => {
        const name = text(el);
        if (name) add({ label: name, section: "Education", keywords: [text(el.parentElement)], el: el.parentElement ?? el });
    });
    const skills = new Set<string>();
    document.querySelectorAll<HTMLElement>("#skills-achievements [data-skill]").forEach((el) => {
        const skill = el.dataset.skill ?? "";
        if (!skill || skills.has(skill)) return; // (once each, however many places it's listed at)
        skills.add(skill);
        const trail = (SKILL_USAGE[skill] ?? FALLBACK_USAGE).map((u) => u.label).join(" · ");
        // Selecting lights up everywhere it was used
        add({ label: skill, section: "Skills", hint: trail, keywords: [trail], el, after: (it) => (it as HTMLElement).click() });
    });
    document.querySelectorAll("#skills-achievements h4").forEach((h) => {
        const card = h.closest("a") ?? h;
        add({ label: text(h), section: "Achievements", keywords: [text(card)], el: card });
    });
    document.querySelectorAll("#projects h4").forEach((h) => {
        // (the card's link lies under it, not round the title: its words are in the card's wrapper)
        add({ label: text(h), section: "Projects", keywords: [text(h.closest(".group") ?? h).slice(0, 1000)], el: h });
    });
    document.querySelectorAll("#publications h4").forEach((h) => {
        const card = h.closest(".group") ?? h;
        // The whole abstract too, which is not on screen while the plain-English version shows
        const extra = card.querySelector("[data-search]")?.getAttribute("data-search") ?? "";
        add({ label: text(h), section: "Publications", keywords: [`${text(card)} ${extra}`.slice(0, 4000)], el: card });
    });
    return hits;
}

// Which section the middle of the screen is in
export function currentSectionId(): string {
    if (window.scrollY < window.innerHeight * 0.5) return "";
    const mid = window.innerHeight / 2;
    for (const s of SECTIONS) {
        const r = document.getElementById(s.id)?.getBoundingClientRect();
        if (r && r.top <= mid && r.bottom >= mid) return s.id;
    }
    return "";
}

// Whole-word-prefix matching. cmdk's default fuzzy score treats a query as
// scattered letters, which across a long card's text matches nearly anything.
// Every word typed must begin a word in the item (label first, then its
// keywords); a match on the label itself ranks above one found only in the text.
export function paletteFilter(value: string, search: string, keywords?: string[]): number {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return 1;
    const label = value.toLowerCase();
    const body = `${label} ${(keywords ?? []).join(" ").toLowerCase()}`;
    const starts = (hay: string, w: string) => hay.startsWith(w) || hay.includes(` ${w}`) || hay.includes(`(${w}`) || hay.includes(`-${w}`);
    if (!words.every((w) => starts(body, w))) return 0;
    const head = (keywords?.[0] ?? "").toLowerCase();
    return words.every((w) => starts(head, w) || starts(label, w)) ? 1 : 0.4;
}
