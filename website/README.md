# Comfort website

The official site for Comfort, the Android music player in this repository. It is a
Next.js app that lives beside the Android project and deploys to Vercel from the
`website` root directory.

- Production: <https://comfort-akhilpal312-9636.vercel.app>
- APK download: `/downloads/Comfort-v1.0.0.apk` (served by the same deployment)
- Update manifest: `/api/update` (read by the app's own updater)

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Framer Motion, Lucide icons.

## Run locally

```bash
cd website
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
```

## Where things live

| Path | Purpose |
| --- | --- |
| `lib/site.ts` | Single source of truth: brand copy, developer links, APK metadata, features, screenshots |
| `components/` | Navbar, HeroSection, PhoneMockup, FeatureSection, ScreenshotGallery, Lightbox, AboutSection, DeveloperCard, DownloadSection, Footer |
| `app/page.tsx` | Page composition plus `SoftwareApplication` JSON-LD |
| `app/privacy`, `app/terms` | Legal pages |
| `public/img/` | Logo, developer photo and real app screenshots |
| `public/downloads/` | The released APK that the download button serves |
| `lib/analytics.ts` | Download counts: Supabase access and the GitHub release sync |
| `lib/admin-auth.ts` | The administrator password check and its signed cookie |
| `app/api/download` | One counted download, then a redirect to the APK |
| `app/api/stats` | The public totals behind the live counter |
| `app/api/first-launch` | One anonymous report per app installation |
| `app/api/github/sync` | GitHub release refresh, for Vercel Cron and the dashboard |
| `app/admin` | Private download analytics dashboard |

## Download statistics

The counter on the home page is real. It has three parts:

- **Website downloads**: one row in Supabase for each request to `/api/download`.
  Crawlers and link previews are ignored, and the same client asking twice in two
  minutes counts once. Page views never count.
- **GitHub downloads**: the sum of `download_count` on `.apk` and `.aab` assets of
  every published release, read from the GitHub REST API. Stars, forks and the
  source ZIPs are ignored. The result is cached in `github_releases` and refreshed
  when it is older than fifteen minutes, and once a day by the cron in
  `vercel.json`.
- **First app launches**: one report per installation, sent by the Android app.
  This counts installations that opened the app, not people.

### Environment

| Variable | Used for |
| --- | --- |
| `SUPABASE_URL` | Server-side database calls |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side database calls; never exposed |
| `NEXT_PUBLIC_SUPABASE_URL` | The browser's realtime subscription |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Realtime only; may read the single statistics row |
| `ADMIN_PASSWORD` | The `/admin` login |
| `ADMIN_SESSION_SECRET` | Signs the admin cookie |
| `CRON_SECRET` | Authenticates the daily GitHub sync |
| `GITHUB_TOKEN` | Optional; raises the GitHub API rate limit |

Without the Supabase variables the counter shows that statistics are unavailable and
the rest of the site works as before.

## Releasing a new version

1. Build the APK and copy it to `public/downloads/Comfort-v<version>.apk`.
2. Update `site.apk` in `lib/site.ts`: `versionName`, `versionCode`, `fileName`,
   `path`, `sizeBytes`, `sizeLabel`, `sha256`, `releaseDate`.
3. Keep the `Content-Disposition` header in `next.config.mjs` in step with the file name.
4. Commit and push `main`; the Vercel project `comfort` builds the `website` directory.

## Attribution

Comfort is a GPL-3.0 fork of the open-source Square player. The footer and legal
pages state that lineage; the site does not claim the inherited source was
written by this project.
