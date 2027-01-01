import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { VisitorsStar } from "./star";

const description = "Everyone who visits this site feeds one star. It grows with every visitor, and if nobody comes for three days, it dies, and the next visitor lights another.";

export const metadata = experimentMetadata("/star", "Kept alive by visitors", description, "A star kept alive by visitors");

export default function StarPage() {
    return (
        <main className="min-h-dvh overflow-x-clip bg-black text-white">
            <VisitorsStar />
        </main>
    );
}
