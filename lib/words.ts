// What visitors write and others will read, made fit to show: one line of plain
// text, without markup, and without the crudest words. Deliberately small: it
// catches drive-by crudeness, not someone determined; the limits on how much and how
// often do more (lib/guard.ts). For the guestbook, the leaderboards and the slowest inbox.

const BLOCKLIST = ["fuck", "shit", "bitch", "cunt", "asshole", "dick", "bastard", "slut", "whore", "nigger", "faggot", "retard", "rape"];

export function plainText(input: unknown, max: number): string {
    if (typeof input !== "string") return "";
    return input
        .normalize("NFC")
        .replace(/<[^>]*>/g, "")
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        // (nothing invisible, or that turns text round; the joiners Hindi and emoji need stay)
        .replace(/(?![\u200c\u200d])[\p{Cf}\p{Co}]/gu, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
        // (not left holding half an emoji)
        .replace(/[\uD800-\uDBFF]$/, "");
}

export const isCrude = (text: string) => BLOCKLIST.some((word) => new RegExp(`\\b${word}`, "i").test(text));
/** A web address, however it's written: what spam is for. */
export const hasLink = (text: string) => /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|in|ru|xyz|top|shop|site|online|info|biz|co|me|app|dev|link|click)\b/i.test(text);
