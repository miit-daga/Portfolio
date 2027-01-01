import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { InsideADot } from "./dot";

const description = "Zoom into a single dot of your own screen: past its three lamps, a hair, blood cells, bacteria and a virus, to atoms, and what's inside one.";

export const metadata = experimentMetadata("/dot", "Inside one dot of your screen", description);

export default function DotPage() {
    return (
        <main>
            <InsideADot />
        </main>
    );
}
