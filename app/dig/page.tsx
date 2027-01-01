import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { Dig } from "./dig";

const description = "Dig straight down from your own town: past the deepest mine and the deepest hole, through glowing rock and liquid iron, to the middle of the Earth and out the other side.";

export const metadata = experimentMetadata("/dig", "Dig straight down, through the Earth", description);

export default function DigPage() {
    return (
        <main>
            <Dig />
        </main>
    );
}
