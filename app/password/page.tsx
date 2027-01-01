import { experimentMetadata } from "@/lib/experiment-metadata";
import "../experiments.css";
import { Password } from "./password";

const description = "Type a password like yours, and see what gives it away and how soon it would be guessed. It never leaves the page.";

export const metadata = experimentMetadata("/password", "How long would your password last?", description);

export default function PasswordPage() {
    return (
        <main>
            <Password />
        </main>
    );
}
