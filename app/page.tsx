import Home from "@/components/home";
import { getRepos } from "@/lib/repos";

// The home page. Its projects come with it, so the section is there from the
// start instead of arriving after the page; made again at most every 15 minutes
export const revalidate = 900;

export default async function Page() {
  // (if GitHub doesn't answer, the section asks for them itself, as the page opens)
  const repos = await getRepos().catch((error) => {
    console.error("Home: projects not included:", error instanceof Error ? error.message : error);
    return null;
  });
  return <Home repos={repos?.length ? repos : null} />;
}
