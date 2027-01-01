import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { Neighbourhood } from "./neighbourhood";

const description = "The solar system laid out to scale over your own streets: make the Sun a football, and see which corner the Earth would be on, and how far you'd walk to Neptune.";

export const metadata = experimentMetadata("/neighbourhood", "The solar system in your neighbourhood", description);

export default function NeighbourhoodPage() {
    return (
        <main>
            <Neighbourhood />
        </main>
    );
}
