import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { Journey } from "./journey";

const description = "The real trip this page made to you, over the Earth as it is this minute: which city it came from, how long it took, and how long light alone would need.";

export const metadata = experimentMetadata("/journey", "How this page reached you", description);

export default function JourneyPage() {
    return (
        <main>
            <Journey />
        </main>
    );
}
