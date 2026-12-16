import { FavoritesClient } from "@/components/FavoritesClient";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Favorites",
  description:
    "Keep your favorite songs in one place on Comfort Music. Favorites are stored in your browser and playable with official preview clips.",
  path: "/favorites",
});

export default function FavoritesPage() {
  return <FavoritesClient />;
}
