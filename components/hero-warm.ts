import { warmNebula } from "@/components/ui/hero-nebula";
import { fireDisc } from "@/lib/sun-disc";

const PORTRAIT = "/hero-portrait.png";

/** What the hero draws or fetches as it appears, done beforehand, while the entry screen is up. */
export function warmHero() {
    warmNebula().catch(() => {}); // (as it was, then)
    fireDisc();
    // (its picture, at the size and density next/image will ask for)
    const px = 500 * window.devicePixelRatio;
    const w = [640, 750, 828, 1080, 1200, 1920, 2048, 3840].find((x) => x >= px) ?? 3840;
    const img = new Image();
    img.src = `/_next/image?url=${encodeURIComponent(PORTRAIT)}&w=${w}&q=75`;
    img.decode().catch(() => {});
}
