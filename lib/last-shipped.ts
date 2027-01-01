import { unstable_cache } from "next/cache";
import { Octokit } from "@octokit/core";
import { rested } from "./kept";
import { newestShipped, type Shipped } from "./shipped";

// The newest change to this site worth telling (lib/shipped.ts), from its own
// commits on GitHub. Asked for at most once in ten minutes, and afresh by each new
// version of the site, so what has just gone out is told at once. (A failure throws,
// and isn't kept.)
async function fetchShipped(): Promise<Shipped | null> {
    const octokit = new Octokit({ auth: process.env.GITHUB_API_TOKEN });
    const { data } = await octokit.request("GET /repos/{owner}/{repo}/commits", {
        owner: "miit-daga",
        repo: "Portfolio",
        sha: "main",
        per_page: 20,
        request: { signal: AbortSignal.timeout(6000) },
        headers: { "X-GitHub-Api-Version": "2022-11-28" },
    });
    return newestShipped(data.map((c) => ({ message: c.commit.message, at: c.commit.committer?.date ?? "", url: c.html_url })));
}

// (GitHub down or slow: not asked again for a minute)
const ask = rested(fetchShipped, 60_000);
const stored = unstable_cache(ask, ["last-shipped", process.env.VERCEL_GIT_COMMIT_SHA ?? ""], { revalidate: 600 });

export const getLastShipped = () => stored("");
