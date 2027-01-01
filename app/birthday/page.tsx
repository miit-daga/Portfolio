import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { Birthday } from "./birthday";

const description = "See the real sky over your town the moment you were born, and find your birthday star: the one whose light set out about then, and is arriving now.";

export const metadata = experimentMetadata("/birthday", "The sky the night you were born", description);

export default function BirthdayPage() {
    return (
        <main>
            <Birthday />
        </main>
    );
}
