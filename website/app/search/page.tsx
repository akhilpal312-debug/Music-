import { Suspense } from "react";
import { SearchClient } from "@/components/SearchClient";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Search Music",
  description:
    "Search songs, albums and artists on Comfort Music. Play real preview clips from the live Apple Music catalogue in your browser.",
  path: "/search",
});

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="container-x pb-20 pt-32">
          <p className="text-sm text-silver/70">Loading search…</p>
        </main>
      }
    >
      <SearchClient />
    </Suspense>
  );
}
