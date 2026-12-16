import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { site } from "@/lib/site";
import { PlayerProvider } from "@/components/PlayerProvider";
import { SiteChrome } from "@/components/SiteChrome";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: site.title,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  keywords: [
    "Comfort Music",
    "Comfort Music Player",
    "Comfort Android Music Player",
    "Comfort by Akhil",
    "Comfort app",
    "Comfort APK",
    "Android music player",
    "free music player",
    "music player",
  ],
  authors: [{ name: site.developer.name, url: site.developer.instagramUrl }],
  creator: site.developer.name,
  publisher: site.developer.name,
  category: "music",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: `${site.url}/`,
    siteName: site.name,
    locale: "en_IN",
    title: site.title,
    description: site.description,
    images: [
      { url: "/img/logo.png", width: 1024, height: 1024, alt: `${site.name} logo` },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: site.title,
    description: site.description,
    images: ["/img/logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [{ url: "/icon.png", type: "image/png" }],
    apple: [{ url: "/icon.png" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#070708",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body className="bg-ink-950 font-sans text-pearl antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-champagne focus:px-4 focus:py-2 focus:text-sm focus:text-ink-950"
        >
          Skip to main content
        </a>
        <PlayerProvider>
          <SiteChrome>{children}</SiteChrome>
        </PlayerProvider>
      </body>
    </html>
  );
}
