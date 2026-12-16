import type { Metadata } from "next";
import { site } from "@/lib/site";

const OG_IMAGE = {
  url: "/img/logo.png",
  width: 1024,
  height: 1024,
  alt: `${site.name} logo`,
};

/** Unique title, description, canonical URL and social cards for one page. */
export function pageMeta({
  title,
  description,
  path,
  type = "website",
  noIndex = false,
}: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  noIndex?: boolean;
}): Metadata {
  const cleanPath = path === "/" ? "/" : path.replace(/\/$/, "");
  const url = cleanPath === "/" ? `${site.url}/` : `${site.url}${cleanPath}`;

  return {
    title: cleanPath === "/" ? { absolute: site.title } : title,
    description,
    alternates: { canonical: cleanPath },
    openGraph: {
      type,
      url,
      siteName: site.name,
      locale: "en_IN",
      title: cleanPath === "/" ? site.title : `${title} · ${site.name}`,
      description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: cleanPath === "/" ? site.title : `${title} · ${site.name}`,
      description,
      images: [OG_IMAGE.url],
    },
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}
