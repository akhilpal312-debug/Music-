import { HeroSection } from "@/components/HeroSection";
import { WebPlayerPromo } from "@/components/WebPlayerPromo";
import { FeatureSection } from "@/components/FeatureSection";
import { ScreenshotGallery } from "@/components/ScreenshotGallery";
import { AboutSection } from "@/components/AboutSection";
import { DeveloperCard } from "@/components/DeveloperCard";
import { DownloadStats } from "@/components/DownloadStats";
import { DownloadSection } from "@/components/DownloadSection";
import { screenshots, site } from "@/lib/site";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: site.title,
  description: site.description,
  path: "/",
});

export default function HomePage() {
  const appLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: site.appName,
    alternateName: "Comfort Music Player",
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Android 8.0+",
    softwareVersion: site.apk.versionName,
    fileSize: `${site.apk.sizeBytes} B`,
    downloadUrl: `${site.url}/download`,
    installUrl: `${site.url}${site.apk.path}`,
    author: {
      "@type": "Person",
      name: site.developer.name,
      url: site.developer.instagramUrl,
    },
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    license: "https://www.gnu.org/licenses/gpl-3.0.html",
    description: site.description,
    screenshot: screenshots.map((shot) => `${site.url}${shot.src}`),
  };

  const websiteLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.name,
    alternateName: ["Comfort Music", "Comfort Music Player", "Comfort by Akhil"],
    url: `${site.url}/`,
    description: site.description,
    inLanguage: "en",
    publisher: {
      "@type": "Person",
      name: site.developer.name,
      url: site.developer.instagramUrl,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${site.url}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Comfort Music screenshots",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Now Playing", url: `${site.url}/img/player.jpg` },
      { "@type": "ListItem", position: 2, name: "Lyrics", url: `${site.url}/img/lyrics.jpg` },
      { "@type": "ListItem", position: 3, name: "Home", url: `${site.url}/img/home.jpg` },
      { "@type": "ListItem", position: 4, name: "New", url: `${site.url}/img/new.jpg` },
      { "@type": "ListItem", position: 5, name: "Radio", url: `${site.url}/img/radio.jpg` },
      { "@type": "ListItem", position: 6, name: "Search", url: `${site.url}/img/search.jpg` },
    ],
  };

  return (
    <main id="main-content">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([appLd, websiteLd, itemListLd]) }}
      />
      <HeroSection />
      <WebPlayerPromo />
      <FeatureSection />
      <ScreenshotGallery />
      <AboutSection />
      <DeveloperCard />
      <DownloadStats />
      <DownloadSection />
    </main>
  );
}
