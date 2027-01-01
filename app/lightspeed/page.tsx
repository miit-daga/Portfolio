import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { LightMail } from "./light-mail";

const description = "Send a message to the Moon, a planet, Voyager 1 or the nearest star. It travels at the real speed of light, and nobody can read it until it arrives.";

export const metadata = experimentMetadata("/lightspeed", "The slowest inbox", description);

// Messages at the speed of light, in real time (./light-mail.tsx, lib/light-mail.ts)
export default function LightspeedPage() {
    return (
        <main className="min-h-dvh overflow-x-clip bg-black text-white">
            <LightMail />
        </main>
    );
}
