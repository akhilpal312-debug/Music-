import { DiscoverClient } from "@/components/DiscoverClient";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Music Discovery",
  description:
    "Discover popular picks in India and worldwide, browse moods and play real preview clips in your browser with Comfort Music.",
  path: "/discover",
});

export default function DiscoverPage() {
  return <DiscoverClient />;
}
