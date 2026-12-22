// Miit's own visits aren't counted: opening /stats with the key marks that browser
// (each browser and device once), and lib/track.ts and components/analytics.tsx
// then leave it out. Kept in localStorage; /stats has a switch to count it again.
const KEY = "own-visits";

/** Is this browser left out of the counts? */
export function isOwnVisit() {
    try {
        return localStorage.getItem(KEY) === "skip";
    } catch {
        return false;
    }
}

export function countOwnVisits(count: boolean) {
    try {
        localStorage.setItem(KEY, count ? "count" : "skip");
    } catch {
        /* ignore */
    }
}

/** On opening /stats: left out from now on, unless the switch there said otherwise. */
export function markOwnBrowser() {
    try {
        if (!localStorage.getItem(KEY)) countOwnVisits(false);
    } catch {
        /* ignore */
    }
}
