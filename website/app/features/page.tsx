import Link from "next/link";
import {
  Download,
  Headphones,
  ListMusic,
  Mic2,
  Palette,
  Play,
  SlidersHorizontal,
  Sparkles,
  ArrowRight,
  Check,
  Minus,
} from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { ScreenshotGallery } from "@/components/ScreenshotGallery";
import { pageMeta } from "@/lib/seo";
import { features, site } from "@/lib/site";

export const metadata = pageMeta({
  title: "Features",
  description:
    "Explore Comfort Music player features: glass design, synced lyrics, offline mode, background playback, custom audio effects, playlists and more.",
  path: "/features",
});

const icons = {
  play: Play,
  download: Download,
  sliders: SlidersHorizontal,
  headphones: Headphones,
  sparkles: Sparkles,
  mic: Mic2,
  list: ListMusic,
  palette: Palette,
} as const;

const comparison = [
  { feature: "Music discovery and search", web: "Live Apple Music catalogue", app: "Spotify and YouTube Music sources" },
  { feature: "Playback", web: "Official ~30 second preview clips", app: "Full songs and music videos" },
  { feature: "Queue, shuffle and repeat", web: "Yes", app: "Yes" },
  { feature: "Favorites and playlists", web: "Stored in this browser", app: "Saved to your account and device" },
  { feature: "Lyrics", web: "From LRCLIB, where available", app: "Multiple timed sources, translation and karaoke" },
  { feature: "Offline downloads", web: "No", app: "Yes" },
  { feature: "Background playback", web: "Only while the browser page is open", app: "Foreground service, keeps playing" },
  { feature: "Audio effects and equaliser", web: "No", app: "Speed, pitch, reverb, equaliser and presets" },
  { feature: "Glass appearance controls", web: "Fixed Comfort glass theme", app: "Colour, frost and tint controls" },
] as const;

export default function FeaturesPage() {
  return (
    <main id="main-content" className="relative overflow-hidden pb-20 pt-28 sm:pt-32">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(233,203,163,0.13),transparent_65%)] blur-3xl"
      />
      <div className="container-x relative">
        <Reveal>
          <span className="eyebrow">
            <Sparkles className="h-3.5 w-3.5" />
            Features
          </span>
          <h1 className="section-title mt-5 max-w-3xl">
            Everything <span className="gradient-text">you need</span>
          </h1>
          <p className="section-sub max-w-2xl">
            Comfort is built around the music. These are the features of the Android app, and the
            ones you can try here on the website.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/download" className="btn-primary px-6 py-3">
              Download the Android app <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/player" className="btn-ghost px-6 py-3">
              Open web player
            </Link>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => {
            const Icon = icons[feature.icon];
            return (
              <Reveal key={feature.title} delay={index * 0.04}>
                <article className="group h-full rounded-3xl border border-white/[0.07] bg-gradient-to-b from-white/[0.05] to-white/[0.015] p-6 transition duration-300 hover:-translate-y-1 hover:border-champagne/25 hover:from-white/[0.08]">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl border border-champagne/20 bg-champagne/10 text-champagne transition group-hover:bg-champagne/15">
                    <Icon className="h-5 w-5" strokeWidth={1.6} />
                  </span>
                  <h2 className="mt-5 text-base font-medium text-pearl">{feature.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-silver">{feature.body}</p>
                </article>
              </Reveal>
            );
          })}
        </div>

        <section className="mt-20" aria-labelledby="app-vs-web">
          <Reveal>
            <span className="eyebrow">Honest comparison</span>
            <h2 id="app-vs-web" className="section-title mt-5">
              App and <span className="gradient-text">website</span>
            </h2>
            <p className="section-sub">
              The website brings the Comfort look and feel to your browser. Some things only a
              native Android app can do, and we say so plainly.
            </p>
          </Reveal>

          <Reveal delay={0.06} className="mt-8 overflow-x-auto rounded-[1.75rem] border border-white/[0.08]">
            <table className="w-full min-w-[680px] text-left text-sm">
              <caption className="sr-only">
                Feature comparison between the Comfort website and Android app
              </caption>
              <thead className="bg-white/[0.04] text-[10px] uppercase tracking-[0.16em] text-silver/65">
                <tr>
                  <th scope="col" className="px-5 py-4 font-medium">Feature</th>
                  <th scope="col" className="px-5 py-4 font-medium">Comfort Music website</th>
                  <th scope="col" className="px-5 py-4 font-medium">Comfort Android app</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {comparison.map((row) => (
                  <tr key={row.feature} className="align-top">
                    <th scope="row" className="px-5 py-4 font-medium text-pearl">{row.feature}</th>
                    <td className="px-5 py-4 text-silver">
                      <span className="flex items-start gap-2">
                        {row.web === "No" ? (
                          <Minus className="mt-1 h-3.5 w-3.5 shrink-0 text-silver/45" />
                        ) : (
                          <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-champagne/80" />
                        )}
                        {row.web}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-silver">
                      <span className="flex items-start gap-2">
                        <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-champagne/80" />
                        {row.app}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>
        </section>

        <ScreenshotGallery />

        <Reveal className="mt-8 rounded-[1.75rem] border border-white/[0.08] bg-white/[0.03] p-6 sm:p-8">
          <h2 className="font-display text-2xl tracking-tight text-pearl">
            Get the full experience
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-silver">
            Comfort {site.apk.versionName} for Android is free, open source and weighs{" "}
            {site.apk.sizeLabel}. Full streaming, offline music, custom effects and a home-screen
            widget are all inside the app.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/download" className="btn-primary px-5 py-2.5 text-xs">
              Download Comfort {site.apk.versionName}
            </Link>
            <a href={site.repo} target="_blank" rel="noreferrer" className="btn-ghost px-5 py-2.5 text-xs">
              View source on GitHub
            </a>
          </div>
        </Reveal>
      </div>
    </main>
  );
}
