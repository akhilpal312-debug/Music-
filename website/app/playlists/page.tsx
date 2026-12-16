import { PlaylistsClient } from "@/components/PlaylistsClient";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Playlists",
  description:
    "Create playlists in your browser and open live mixes built from real Apple Music charts and catalogue results on Comfort Music.",
  path: "/playlists",
});

export default function PlaylistsPage() {
  return <PlaylistsClient />;
}
