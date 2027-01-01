import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { EclipseOver } from "./eclipse";

const description = "The next solar and lunar eclipses over your own town: the dates, how much goes dark, and how each will look minute by minute from where you are.";

export const metadata = experimentMetadata("/eclipse", "The next solar and lunar eclipse over your town", description, "The next eclipse over you");

export default function EclipsePage() {
    return (
        <main>
            <EclipseOver />
        </main>
    );
}
