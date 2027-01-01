import { unstable_cache } from "next/cache";
import { Octokit } from "@octokit/core";
import { rested } from "./kept";
import { FEATURED, isVisible, orderByCuration, type CuratedRepo } from "@/constants/projects";

// The projects, from GitHub: for the home page (app/page.tsx) and for
// /api/github-repos (the terminal, the resume computer), from one shared answer.

// Octokit types `response.data` as `any` for this endpoint, so pin the fields
// we actually read rather than letting them go implicitly untyped.
type GhRepo = {
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  topics?: string[];
  fork: boolean;
};

async function fetchRepos(): Promise<CuratedRepo[]> {
  const octokit = new Octokit({ auth: process.env.GITHUB_API_TOKEN });
  const response = await octokit.request("GET /users/miit-daga/repos", {
    headers: { "X-GitHub-Api-Version": "2022-11-28" },
    per_page: 100, // (30 unless asked, which would drop the last by name)
    request: { signal: AbortSignal.timeout(6000) },
  });
  const visibleRepos = (response.data as GhRepo[]).filter((repo) => isVisible(repo));

  // Fetch language breakdowns for each repo in parallel
  const reposWithLanguages: CuratedRepo[] = await Promise.all(
    visibleRepos.map(async (repo) => {
      let languages: Record<string, number> = {};
      try {
        const langResponse = await octokit.request("GET /repos/{owner}/{repo}/languages", {
          owner: "miit-daga",
          repo: repo.name,
          headers: { "X-GitHub-Api-Version": "2022-11-28" },
          request: { signal: AbortSignal.timeout(6000) },
        });
        languages = langResponse.data as Record<string, number>;
      } catch (error) {
        // (the card does without them, until the next refresh)
        console.warn(`No languages for ${repo.name}:`, error);
      }
      return {
        name: repo.name,
        description: repo.description,
        html_url: repo.html_url,
        // Empty strings are common on GitHub; normalise to null so consumers
        // can truthiness-check before rendering a "live" affordance.
        homepage: repo.homepage || null,
        topics: repo.topics ?? [],
        languages,
        featured: FEATURED.includes(repo.name),
      };
    }),
  );
  return orderByCuration(reposWithLanguages);
}

// Each refresh costs one GitHub call plus one per repo for languages. At 10 s a
// busy hour could spend thousands of calls and brush the rate limit; 15 minutes
// keeps new repos appearing the same day at a fraction of the cost. (A failure
// to list them throws, and isn't kept.)
// (GitHub down or slow: not asked again for a minute)
const stored = unstable_cache(rested(fetchRepos, 60_000), ["github-repos"], { revalidate: 900 });

export const getRepos = () => stored("");
