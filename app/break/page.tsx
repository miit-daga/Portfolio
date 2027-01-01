import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { BreakIt } from "./break";

const description = "A busy website's machinery, made small and working. Switch off a server, the cache or the database, and watch what the rest does about it. Or be there when tickets go on sale.";

export const metadata = experimentMetadata("/break", "Break my server", description);

export default function BreakPage() {
    return (
        <main>
            <BreakIt />
        </main>
    );
}
