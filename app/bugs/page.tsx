import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { Bugs } from "./bugs";

const description = "A check Miit Daga added to typescript-eslint, and bugs he fixed in Mongoose, Django REST framework, NestJS, SciPy, haystack and mingo, small enough to run in your browser.";

export const metadata = experimentMetadata("/bugs", "Meet the bugs I fixed", description);

export default function BugsPage() {
    return (
        <main>
            <Bugs />
        </main>
    );
}
