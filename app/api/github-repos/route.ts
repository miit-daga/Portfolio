import { NextResponse } from "next/server";
import { getRepos } from "@/lib/repos";

export const revalidate = 900;

// Curation (which repos show, and in what order) lives in constants/projects.ts
// and is applied in lib/repos.ts rather than in the UI, so the Projects section and
// the terminal's `projects` command stay in sync automatically.
export async function GET() {
  try {
    return NextResponse.json(await getRepos());
  } catch (error) {
    console.error("Error fetching repositories:", error);
    return NextResponse.json({ error: "Failed to fetch repositories" }, { status: 500 });
  }
}
