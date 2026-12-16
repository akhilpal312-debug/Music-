import Link from "next/link";
import { ArrowRight, Check, FileDown, Github, ShieldCheck, Smartphone } from "lucide-react";
import { DownloadSection } from "@/components/DownloadSection";
import { DownloadStats } from "@/components/DownloadStats";
import { Reveal } from "@/components/Reveal";
import { pageMeta } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMeta({
  title: "Download Comfort for Android",
  description:
    "Download Comfort Music Player APK for Android. Free, open source and built by Akhil. Check the version, size, checksum and live download counts.",
  path: "/download",
});

const steps = [
  {
    title: "Download the APK",
    body: `Tap Download APK to get ${site.apk.fileName} (${site.apk.sizeLabel}). The file is served directly from this site.`,
  },
  {
    title: "Allow installs from your browser",
    body: "Android asks for permission the first time you install an app outside Google Play. Allow it for your browser or file manager.",
  },
  {
    title: "Open the file and install",
    body: "Open the downloaded APK from your notifications or Downloads folder, then tap Install. If an older Comfort build uses a different signing key, uninstall it once first.",
  },
  {
    title: "Open Comfort and sign in to your music source",
    body: "Choose Spotify or YouTube Music inside the app. Comfort has no separate account of its own.",
  },
];

export default function DownloadPage() {
  return (
    <main id="main-content" className="relative overflow-hidden pb-10 pt-28 sm:pt-32">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(233,203,163,0.14),transparent_65%)] blur-3xl"
      />
      <div className="container-x relative">
        <Reveal>
          <span className="eyebrow">
            <Smartphone className="h-3.5 w-3.5" />
            Download
          </span>
          <h1 className="section-title mt-5 max-w-3xl">
            Comfort for <span className="gradient-text">Android</span>
          </h1>
          <p className="section-sub max-w-2xl">
            The full Comfort experience in one APK: streaming, offline music, synced lyrics, custom
            effects and the glass interface. Free and open source, with no account from us.
          </p>
          <div className="mt-7 flex flex-wrap gap-2">
            <a href={`/api/download?type=apk&version=${site.apk.versionName}`} className="btn-primary px-6 py-3">
              <FileDown className="h-4 w-4" /> Download APK · {site.apk.sizeLabel}
            </a>
            <a href={site.releases} target="_blank" rel="noreferrer" className="btn-ghost px-6 py-3">
              <Github className="h-4 w-4" /> All GitHub releases
            </a>
          </div>
          <p className="mt-3 text-[11px] text-silver/55">
            Version {site.apk.versionName} (build {site.apk.versionCode}) · released{" "}
            {site.apk.releaseDate} · Android 8.0 or newer
          </p>
        </Reveal>
      </div>

      <DownloadSection />

      <section className="container-x relative pb-4">
        <Reveal className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[1.75rem] border border-white/[0.08] bg-white/[0.03] p-6 sm:p-8">
            <span className="eyebrow">
              <ShieldCheck className="h-3.5 w-3.5" />
              Install guide
            </span>
            <h2 className="mt-5 font-display text-3xl tracking-tight text-pearl">
              How to install Comfort
            </h2>
            <ol className="mt-6 space-y-5">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-4">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-champagne/25 bg-champagne/10 font-display text-base text-champagne">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-sm font-medium text-pearl">{step.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-silver/80">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-[1.75rem] border border-champagne/20 bg-gradient-to-br from-champagne/[0.1] via-white/[0.03] to-transparent p-6 sm:p-8">
              <p className="text-[10px] uppercase tracking-[0.2em] text-champagne/80">
                What&apos;s new in {site.apk.versionName}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-silver">{site.apk.releaseNotes}</p>
            </div>

            <div className="rounded-[1.75rem] border border-white/[0.08] bg-white/[0.03] p-6 sm:p-8">
              <h2 className="font-display text-2xl tracking-tight text-pearl">Also try the web player</h2>
              <p className="mt-2 text-sm leading-relaxed text-silver">
                No phone nearby? Open the browser player and listen to real official preview clips
                with the same Comfort look.
              </p>
              <Link href="/player" className="btn-ghost mt-4 px-5 py-2.5 text-xs">
                Open web player <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <ul className="mt-5 space-y-2 text-xs text-silver/70">
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-champagne/75" />
                  Comfort is not published on Google Play. Only install builds from this site or the
                  official GitHub releases.
                </li>
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-champagne/75" />
                  Compare the SHA-256 checksum above after downloading if you want to verify the file.
                </li>
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      <DownloadStats />
    </main>
  );
}
