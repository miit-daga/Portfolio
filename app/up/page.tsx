import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { Up } from "./up";

const description = "Rise from your own town over its real streets, past planes, the edge of space and the space station, as far as the Moon.";

export const metadata = experimentMetadata("/up", "Go straight up", description);

export default function UpPage() {
    return (
        <main>
            <Up />
        </main>
    );
}
