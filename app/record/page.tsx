import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { VisitRecord } from "./record";

const description = "What you do on this site becomes a vinyl record: its tune, its grooves and its sleeve, all from your own visit. Play it, keep it, or send it to a friend.";

export const metadata = experimentMetadata("/record", "Your visit, on a record", description);

export default function RecordPage() {
    return (
        <main className="min-h-dvh overflow-x-clip bg-[#070709] text-white" style={{ backgroundImage: "radial-gradient(60% 55% at 32% 45%, rgba(253,230,138,0.055), transparent 70%)" }}>
            <VisitRecord />
        </main>
    );
}
