import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { Future } from "./future";

const description = "Drag time forward, from today to the last star: what's coming for the Earth and the Sun, and what will be left of this site.";

export const metadata = experimentMetadata("/future", "This site, in the far future", description);

export default function FuturePage() {
    return (
        <main>
            <Future />
        </main>
    );
}
