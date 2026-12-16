import Link from "next/link";
import { BookOpen, Bug, Github, Instagram, LifeBuoy, MessageCircleQuestion, ShieldCheck } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { pageMeta } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMeta({
  title: "Support",
  description:
    "Get help with Comfort Music and the Comfort Android app: installation, updates, web player previews, lyrics, favorites, privacy and how to report a bug.",
  path: "/support",
});

const faqs = [
  {
    q: "How do I install Comfort on Android?",
    a: "Open the Download page and get the APK. Allow installs from your browser when Android asks, open the downloaded file and tap Install. Comfort is not on Google Play.",
  },
  {
    q: "The new APK will not install over my old Comfort app.",
    a: "Android refuses an update signed with a different key. If your older copy came from a different signing key, uninstall it once, then install the new APK. Uninstalling removes local playlists and downloads, so export anything you want to keep first.",
  },
  {
    q: "Why can the web player only play short clips, while the app plays full songs?",
    a: "The website plays the official preview clips that Apple's public catalogue provides, which are about 30 seconds long. Full-length streaming needs the native Comfort Android app with your own Spotify or YouTube Music account. The website does not pretend to have full tracks.",
  },
  {
    q: "Do I need an account on the Comfort Music website?",
    a: "No. Browsing, searching, playing previews and downloading the Android app need no account. Favorites and playlists on the website are stored only in your browser. There is no sign-up form.",
  },
  {
    q: "Where are my website favorites and playlists stored?",
    a: "In this browser's local storage on your device. They are not uploaded to a server. Clearing site data, using private browsing or switching browsers will remove them. The admin analytics dashboard is the only place with a login, and it is only for the developer.",
  },
  {
    q: "Why do some songs have no lyrics on the website?",
    a: "Website lyrics come from LRCLIB, an open community-built lyrics database. If a song has no entry there, the player says so instead of inventing lines. The Android app also uses several other lyric sources and timed karaoke views.",
  },
  {
    q: "The web player did not start when I opened the page.",
    a: "Browsers block sound until you interact with the page. Press the play button on a song once, and playback starts. If a preview still fails, check your connection and press play again; some songs may not have an audio preview in your region.",
  },
  {
    q: "What data does the download counter collect?",
    a: "Only real download totals: one row in the analytics database per counted download with the version, file type and time. Your name, email and IP address are not stored. Crawlers and repeated clicks within two minutes do not add a count. Read the Privacy Policy for the full detail.",
  },
  {
    q: "Where do I report a bug or request a feature?",
    a: "Use the public GitHub issue tracker. Include your phone model, Android version, Comfort version and clear steps to reproduce the problem. For short questions or updates, Instagram is the developer's public account.",
  },
];

export default function SupportPage() {
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };

  return (
    <main id="main-content" className="relative overflow-hidden pb-20 pt-28 sm:pt-32">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-[480px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(233,203,163,0.12),transparent_65%)] blur-3xl"
      />
      <div className="container-x relative max-w-4xl">
        <Reveal>
          <span className="eyebrow">
            <LifeBuoy className="h-3.5 w-3.5" />
            Support
          </span>
          <h1 className="section-title mt-5 max-w-3xl">
            How can we <span className="gradient-text">help?</span>
          </h1>
          <p className="section-sub max-w-2xl">
            Answers to common questions about Comfort Music and the Comfort Android app. There is no
            contact form and no support ticket system — these are the real ways to reach the
            developer.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          <a
            href={site.issues}
            target="_blank"
            rel="noreferrer"
            className="group rounded-[1.5rem] border border-white/[0.08] bg-white/[0.03] p-5 transition hover:-translate-y-0.5 hover:border-champagne/25"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-champagne/20 bg-champagne/10 text-champagne">
              <Bug className="h-4 w-4" />
            </span>
            <h2 className="mt-3 text-sm font-medium text-pearl">Report a bug</h2>
            <p className="mt-1 text-xs leading-relaxed text-silver/75">
              Open an issue on GitHub with steps to reproduce it.
            </p>
          </a>
          <a
            href={site.developer.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="group rounded-[1.5rem] border border-white/[0.08] bg-white/[0.03] p-5 transition hover:-translate-y-0.5 hover:border-champagne/25"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-champagne/20 bg-champagne/10 text-champagne">
              <Instagram className="h-4 w-4" />
            </span>
            <h2 className="mt-3 text-sm font-medium text-pearl">Ask on Instagram</h2>
            <p className="mt-1 text-xs leading-relaxed text-silver/75">
              Message {site.developer.instagramHandle} for quick questions.
            </p>
          </a>
          <a
            href={site.repo}
            target="_blank"
            rel="noreferrer"
            className="group rounded-[1.5rem] border border-white/[0.08] bg-white/[0.03] p-5 transition hover:-translate-y-0.5 hover:border-champagne/25"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-champagne/20 bg-champagne/10 text-champagne">
              <Github className="h-4 w-4" />
            </span>
            <h2 className="mt-3 text-sm font-medium text-pearl">Read the source</h2>
            <p className="mt-1 text-xs leading-relaxed text-silver/75">
              Comfort is GPL-3.0 open source. Builds and code live on GitHub.
            </p>
          </a>
        </div>

        <section className="mt-12" aria-labelledby="faq-heading">
          <Reveal>
            <span className="eyebrow">
              <MessageCircleQuestion className="h-3.5 w-3.5" />
              Frequently asked
            </span>
            <h2 id="faq-heading" className="mt-4 font-display text-3xl tracking-tight text-pearl">
              Questions and answers
            </h2>
          </Reveal>

          <div className="mt-6 space-y-3">
            {faqs.map((item, index) => (
              <Reveal key={item.q} delay={index * 0.025}>
                <details className="group rounded-[1.4rem] border border-white/[0.08] bg-white/[0.03] px-5 py-1 open:border-champagne/25 open:bg-white/[0.045]">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-medium text-pearl [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-champagne transition group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="pb-4 pr-6 text-sm leading-relaxed text-silver">{item.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mt-12 grid gap-3 sm:grid-cols-2">
          <div className="rounded-[1.75rem] border border-white/[0.08] bg-white/[0.03] p-6">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-champagne/20 bg-champagne/10 text-champagne">
              <BookOpen className="h-4 w-4" />
            </span>
            <h2 className="mt-4 font-display text-2xl text-pearl">Useful pages</h2>
            <ul className="mt-3 space-y-2 text-sm text-silver">
              <li>
                <Link href="/download" className="text-champagne/90 underline-offset-4 hover:underline">
                  Download Comfort for Android
                </Link>
              </li>
              <li>
                <Link href="/features" className="text-champagne/90 underline-offset-4 hover:underline">
                  App and website feature comparison
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-champagne/90 underline-offset-4 hover:underline">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-champagne/90 underline-offset-4 hover:underline">
                  Terms and Conditions
                </Link>
              </li>
            </ul>
          </div>
          <div className="rounded-[1.75rem] border border-white/[0.08] bg-white/[0.03] p-6">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-champagne/20 bg-champagne/10 text-champagne">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h2 className="mt-4 font-display text-2xl text-pearl">A note on safety</h2>
            <p className="mt-3 text-sm leading-relaxed text-silver">
              Only download Comfort from this website or the official GitHub releases. Check the
              SHA-256 checksum shown on the download page if you want to confirm the APK is exactly
              the file published here. The developer will never ask for your password or payment.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
