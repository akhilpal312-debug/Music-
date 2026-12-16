import { AdminClient } from "@/components/AdminClient";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Download analytics",
  description: "Private Comfort Music download analytics dashboard.",
  path: "/admin",
  noIndex: true,
});

export default function AdminPage() {
  return <AdminClient />;
}
