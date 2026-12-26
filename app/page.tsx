import type { Metadata } from "next";
import Home from "@/components/home";
import { HOME_PAGE } from "@/lib/structured-data";
import { getRepos } from "@/lib/repos";
import { HomeText } from "./home-text";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// The home page. Its projects come with it, so the section is there from the
// start instead of arriving after the page; made again at most every 15 minutes
export const revalidate = 900;

export default async function Page() {
  // (if GitHub doesn't answer, the section asks for them itself, as the page opens)
  const repos = await getRepos().catch((error) => {
    console.error("Home: projects not included:", error instanceof Error ? error.message : error);
    return null;
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(HOME_PAGE) }} />
      <Home repos={repos?.length ? repos : null} />
      <HomeText />
    </>
  );
}
