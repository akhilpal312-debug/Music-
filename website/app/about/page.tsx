import Link from "next/link";
import { Github, Heart, Instagram, Music2, ShieldCheck, Sparkles } from "lucide-react";
import { DeveloperCard } from "@/components/DeveloperCard";
import { AboutSection } from "@/components/AboutSection";
import { Reveal } from "@/components/Reveal";
import { pageMeta } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMeta({
  title: "About Developer",
  description:
    "Meet Akhil, the developer behind Comfort Music and the Comfort Android music player. Learn about the project, its open-source roots and how to follow updates.",
  path: "/about",
  type: "article",
});

export default function AboutPage() {
  const personLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: site.developer.name,
    jobTitle: site.developer.role,
    url: `${site.url}/about`,
    sameAs: [site.developer.instagramUrl, site.repo],
    worksFor: { "@type": "Organization", name: site.name, url: `${site.url}/` },
  };

  return (
    <main id="main-content" className="relative overflow-hidden pb-16 pt-28 sm:pt-32">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personLd) }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(223,168,146,0.13),transparent_65%)] blur-3xl"
      />
      <div className="container-x relative">
        <Reveal className="max-w-3xl">
          <span className="eyebrow">
            <Sparkles className="h-3.5 w-3.5" />
            About developer
          </span>
          <h1 className="section-title mt-5">
            Built by <span className="gradient-text">Akhil</span>
          </h1>
          <p className="section-sub max-w-2xl">
            Comfort is designed, built and maintained by Akhil. One developer, a clear idea: a music
            player that feels calm, looks beautiful and stays free for everyone.
          </p>
        </Reveal>
      </div>

      <DeveloperCard />
      <AboutSection />

      <section className="container-x relative pb-8">
        <div className="grid gap-4 md:grid-cols-3">
          <Reveal className="h-full">
            <article className="h-full rounded-[1.75rem] border border-white/[0.08] bg-white/[0.03] p-6">
              <span className="grid h-11 w-11 place-items-center rounded-2xl border border-champagne/20 bg-champagne/10 text-champagne">
                <Music2 className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-display text-2xl text-pearl">The idea</h2>
              <p className="mt-2 text-sm leading-relaxed text-silver">
                Comfort started as a fork of the open-source Square player and grew into its own
                experience: glass surfaces, artwork-led colour, quiet typography and controls that
                stay out of the way.
              </p>
            </article>
          </Reveal>

          <Reveal delay={0.05} className="h-full">
            <article className="h-full rounded-[1.75rem] border border-white/[0.08] bg-white/[0.03] p-6">
              <span className="grid h-11 w-11 place-items-center rounded-2xl border border-champagne/20 bg-champagne/10 text-champagne">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-display text-2xl text-pearl">Open source</h2>
              <p className="mt-2 text-sm leading-relaxed text-silver">
                Comfort is released under the {site.license} license. The source, the inherited
                Square code and all third-party credits are public in the GitHub repository, so
                anyone can inspect, learn from or contribute to it.
              </p>
              <a href={site.repo} target="_blank" rel="noreferrer" className="btn-ghost mt-4 px-4 py-2 text-xs">
                <Github className="h-3.5 w-3.5" /> Open the repository
              </a>
            </article>
          </Reveal>

          <Reveal delay={0.1} className="h-full">
            <article className="h-full rounded-[1.75rem] border border-white/[0.08] bg-white/[0.03] p-6">
              <span className="grid h-11 w-11 place-items-center rounded-2xl border border-champagne/20 bg-champagne/10 text-champagne">
                <Heart className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-display text-2xl text-pearl">Follow the project</h2>
              <p className="mt-2 text-sm leading-relaxed text-silver">
                New builds, screenshots and development updates are shared on Instagram and
                published on GitHub Releases. The best way to report a problem is the public issue
                tracker.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={site.developer.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost px-4 py-2 text-xs"
                >
                  <Instagram className="h-3.5 w-3.5" /> {site.developer.instagramHandle}
                </a>
                <Link href="/support" className="btn-ghost px-4 py-2 text-xs">
                  Support
                </Link>
              </div>
            </article>
          </Reveal>
        </div>

        <p className="mt-6 max-w-3xl text-xs leading-relaxed text-silver/55">
          Comfort is a modified fork of the open-source Square player, licensed under {site.license}.
          It is not affiliated with Google, YouTube, Spotify or Apple. All product names and
          trademarks belong to their respective owners.
        </p>
      </section>
    </main>
  );
}
