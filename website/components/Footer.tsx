import Image from "next/image";
import Link from "next/link";
import { Github, Instagram } from "lucide-react";
import { footerNav, site } from "@/lib/site";

export function Footer() {
  return (
    <footer className="relative mt-12 border-t border-white/[0.07] bg-ink-950/80">
      <div className="container-x grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.25fr_0.65fr_0.65fr_0.9fr]">
        <div className="sm:col-span-2 lg:col-span-1">
          <Link href="/" className="inline-flex items-center gap-3" aria-label={`${site.name} home`}>
            <span className="relative h-10 w-10 overflow-hidden rounded-xl border border-white/10">
              <Image src="/img/logo.png" alt="" fill sizes="40px" className="object-cover" />
            </span>
            <span className="font-display text-2xl tracking-tight">{site.name}</span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-silver">
            {site.tagline}. The official home of Comfort, the free and open-source Android music
            player built by {site.developer.name}.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <a
              href={site.developer.instagramUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`${site.developer.name} on Instagram`}
              className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-silver transition hover:text-pearl"
            >
              <Instagram className="h-4 w-4" />
            </a>
            <a
              href={site.repo}
              target="_blank"
              rel="noreferrer"
              aria-label="Comfort source code on GitHub"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-silver transition hover:text-pearl"
            >
              <Github className="h-4 w-4" />
            </a>
            <a
              href="/admin"
              rel="nofollow"
              className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-[11px] text-silver/70 transition hover:text-pearl"
            >
              Analytics
            </a>
          </div>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-silver/60">Listen</p>
          <ul className="mt-4 space-y-2.5">
            {footerNav.slice(0, 5).map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-sm text-silver transition hover:text-pearl">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-silver/60">Discover</p>
          <ul className="mt-4 space-y-2.5">
            {footerNav.slice(5).map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-sm text-silver transition hover:text-pearl">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-silver/60">Legal & help</p>
          <ul className="mt-4 space-y-2.5">
            <li>
              <Link href="/privacy" className="text-sm text-silver transition hover:text-pearl">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="text-sm text-silver transition hover:text-pearl">
                Terms and Conditions
              </Link>
            </li>
            <li>
              <Link href="/support" className="text-sm text-silver transition hover:text-pearl">
                Support
              </Link>
            </li>
            <li>
              <a
                href={site.issues}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-silver transition hover:text-pearl"
              >
                Report a problem
              </a>
            </li>
            <li>
              <a
                href={site.releases}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-silver transition hover:text-pearl"
              >
                GitHub releases
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/[0.07]">
        <div className="container-x flex flex-col gap-3 py-6 text-xs text-silver/70 sm:flex-row sm:items-start sm:justify-between">
          <p className="shrink-0">
            © {new Date().getFullYear()} {site.developer.name}. Comfort is released under the{" "}
            {site.license} license.
          </p>
          <p className="max-w-2xl leading-relaxed">
            Comfort is a modified fork of the open-source Square player, licensed under the{" "}
            {site.license} license. The inherited source and its credits are kept in the{" "}
            <a
              href={site.repo}
              target="_blank"
              rel="noreferrer"
              className="text-champagne/90 underline-offset-4 hover:underline"
            >
              public repository
            </a>
            . Comfort is not affiliated with Google, YouTube, Spotify or Apple; all trademarks
            belong to their respective owners.
          </p>
        </div>
      </div>
    </footer>
  );
}
