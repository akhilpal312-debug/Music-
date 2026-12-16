import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { pageMeta } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Privacy Policy",
  description: `How the ${site.name} website, web player and Comfort Android app handle data.`,
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <main id="main-content" className="container-x max-w-3xl pb-16 pt-28">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-xs text-silver transition hover:text-pearl"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to {site.name}
      </Link>

      <h1 className="mt-8 font-display text-4xl tracking-tight sm:text-5xl">Privacy Policy</h1>
      <p className="mt-3 text-xs uppercase tracking-[0.18em] text-silver/60">
        Last updated 16 December 2026
      </p>

      <div className="mt-8 space-y-8 text-sm leading-relaxed text-silver">
        <p>
          This policy covers three things: the Comfort Music website, the browser music player on
          it, and the Comfort Android application. It describes only what is actually implemented.
        </p>

        <section>
          <h2 className="text-base font-medium text-pearl">This website</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>No account, sign-up or email address is required to browse, listen or download.</li>
            <li>
              The public site sets no advertising or analytics cookies and loads no third-party
              tracking scripts. The only login is the private developer analytics dashboard, which
              sets a single secure cookie after the administrator signs in.
            </li>
            <li>
              Downloads are served as static files after a counted redirect. We do not gate the APK
              behind a form or an email list.
            </li>
            <li>
              A website download is counted once when the file is requested, so the public counter
              shows real downloads. The counter stores the release version, the file type, the time
              and a temporary one-way fingerprint that stops a repeated click within two minutes
              from counting twice. It does not store your name, email address or IP address.
            </li>
            <li>
              The site is hosted on Cloudflare Pages. Like any web host, Cloudflare records standard
              technical request logs (such as IP address, user agent, requested path and time) for
              security and reliability.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-medium text-pearl">The browser music player</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              Search, discovery and playback use Apple&apos;s public iTunes catalogue, including
              the Apple Music most-played feed when it is available. Audio is the official preview
              clip, about 30 seconds long.
              Requests to Apple go from your browser or from our Cloudflare Pages Function to
              Apple&apos;s servers, and Apple&apos;s own privacy policy applies.
            </li>
            <li>
              Looking up lyrics sends the song title, artist, album name and duration to our Pages
              Function, which asks the open LRCLIB database. The result is cached for a short time.
              No account or device identifier is sent with the lyrics request.
            </li>
            <li>
              Favorites, playlists, queue and volume are stored only in your browser&apos;s local
              storage on your device. They are not uploaded to Comfort or to any account. Clearing
              site data removes them.
            </li>
            <li>
              To show live totals, the download counter may open a realtime connection to Supabase
              and subscribe to the public statistics row. That connection carries no personal
              information.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-medium text-pearl">Download statistics</h2>
          <p className="mt-3">
            The website shows a public download counter. It combines two numbers: downloads started
            on this website, and downloads of the release files counted by the GitHub releases API.
            The first number is written to a Supabase database when the download link is used. The
            second is read from GitHub and cached on our server.
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              Automated requests, crawlers and link previews are not counted. Opening a page is
              never counted as a download.
            </li>
            <li>A repeated request for the same file within two minutes is counted once.</li>
            <li>
              The app sends one anonymous first-launch report, described below. It is shown as
              &ldquo;First app launches&rdquo;, which counts installations that opened the app, not
              unique people.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-medium text-pearl">The Comfort app</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              Comfort requires the internet permission to search for and stream music, artwork and
              lyrics from the music sources it supports.
            </li>
            <li>
              There is no Comfort account and no Comfort server that stores your listening history.
              Your library, playlists, downloads and preferences are stored on your own device.
            </li>
            <li>
              When you play a track, the request goes to the music service that provides it (for
              example Spotify or YouTube Music), and that service&apos;s own privacy policy applies
              to that request.
            </li>
            <li>Files you download for offline listening stay in the app&apos;s storage on your device.</li>
            <li>
              The first time Comfort is opened after installation, it sends one anonymous report:
              a random installation id made on the device, and the app version. A second report for
              the same installation is not sent. It contains no email address, password, phone
              number or account details, and it is not linked to what you listen to. Playback works
              the same if the report never arrives.
            </li>
            <li>
              Comfort checks for updates by reading the version manifest on this website and, if
              that is unavailable, the public GitHub releases API.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-medium text-pearl">Contact</h2>
          <p className="mt-3">
            Questions about this policy can be raised through the{" "}
            <a
              href={site.issues}
              target="_blank"
              rel="noreferrer"
              className="text-champagne/90 underline-offset-4 hover:underline"
            >
              public issue tracker
            </a>{" "}
            or on Instagram{" "}
            <a
              href={site.developer.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="text-champagne/90 underline-offset-4 hover:underline"
            >
              {site.developer.instagramHandle}
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
