import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { Quakes } from "./quakes";

const description = "Every earthquake of the last 24 hours, live on a globe. Press one to see its waves cross the Earth, and to feel how big it was.";

export const metadata = experimentMetadata("/quakes", "The Earth shook today", description);

export default function QuakesPage() {
    return (
        <main>
            <Quakes />
        </main>
    );
}
