import { PlayerPageClient } from "@/components/PlayerPageClient";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Music Player",
  description:
    "The Comfort Music web player: play real Apple Music preview clips, manage the queue, control volume, read lyrics and keep the music playing across pages.",
  path: "/player",
});

export default function PlayerPage() {
  return <PlayerPageClient />;
}
