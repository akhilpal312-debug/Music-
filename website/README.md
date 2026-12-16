# Comfort Music website

The official website for **Comfort**, the Android music player in this repository.
It lives beside the Android project and deploys to **Cloudflare Pages** as a static
Next.js export plus Pages Functions. The Android app is untouched and keeps its own
package ID, builds and features.

- Target production URL: <https://comfort-music.pages.dev>
- Cloudflare Pages project: `comfort-music`
- APK download: `/api/download?type=apk&version=1.2.4` → counted redirect to `/downloads/Comfort-v1.2.4.apk`
- Update manifest: `/api/update`
- Preview/demo branch deploys are created by Cloudflare Pages for non-production branches.

## Stack

Next.js 16 (App Router, static export), React 19, TypeScript, Tailwind CSS, Framer
Motion, Lucide icons. Server work runs in Cloudflare Pages Functions with Web Crypto
and Supabase REST.

## What runs where

| Path | Purpose |
| --- | --- |
| `app/` | All pages: home, discover, search, playlists, favorites, player, features, download, about, support, privacy, terms, admin |
| `components/PlayerProvider.tsx` | HTML5 audio player: queue, shuffle, repeat, seek, volume, favorites, playlists, Media Session |
| `components/PlayerView.tsx`, `PlayerDock.tsx`, `QueuePanel.tsx`, `LyricsPanel.tsx` | Mini dock, draggable full-screen sheet, queue and synced lyrics |
| `lib/site.ts`, `lib/apk.json` | Brand copy, links, feature and screenshot data, APK metadata |
| `lib/music.ts` | Real music data from Apple's public iTunes Search/Lookup API, `/api/music/chart` and LRCLIB lyrics |
| `lib/seo.ts` | Per-page titles, descriptions and canonicals |
| `functions/api/**` | Pages Functions: download counting, stats, first-launch, updater manifest, GitHub sync, admin login/dashboard, chart picks, lyrics lookup |
| `functions/_lib/analytics.ts` | Supabase REST calls and GitHub release count sync |
| `functions/_lib/admin-auth.ts` | HMAC-SHA256 admin cookie using Web Crypto |
| `public/_headers` | Security headers, APK attachment headers, cache headers |
| `public/downloads/` | Released APK served as a static file |
| `public/img/` | Logo, developer photo and real app screenshots |

Browser playback uses the official ~30 second Apple preview clips. Full songs,
offline downloads, background playback, widgets and equaliser are Android-only.
Favorites, playlists and volume stay in the visitor's browser (localStorage); there
are no website accounts.

## Run locally

```bash
cd website
npm ci
npm run build
npx wrangler pages dev out --port 3000
```

`wrangler pages dev` serves the static export and the Pages Functions together on
<http://localhost:3000>. For local secrets, copy `.env.local` to `.dev.vars`
(gitignored); Wrangler loads it automatically.

## Cloudflare Pages deployment

### Direct deploy with Wrangler

```bash
cd website
npm ci
npm run build
npx wrangler whoami
npx wrangler pages project create comfort-music --production-branch main
```

Set the runtime secrets (never commit them):

```bash
npx wrangler pages secret put SUPABASE_URL --project-name comfort-music
npx wrangler pages secret put SUPABASE_SERVICE_ROLE_KEY --project-name comfort-music
npx wrangler pages secret put ADMIN_PASSWORD --project-name comfort-music
npx wrangler pages secret put ADMIN_SESSION_SECRET --project-name comfort-music
npx wrangler pages secret put CRON_SECRET --project-name comfort-music
# Optional: raises the GitHub API rate limit for release syncing.
npx wrangler pages secret put GITHUB_TOKEN --project-name comfort-music
```

For the browser realtime counter, also set these as Pages environment variables:
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Set
`NEXT_PUBLIC_SITE_URL=https://comfort-music.pages.dev` if you ever build for a
different origin. These three are public build-time values; the service role key
and admin secrets are runtime-only and must never be exposed to the browser.

Then publish the built `out` directory:

```bash
npx wrangler pages deploy out --project-name comfort-music --branch main
```

### Automatic deployment from GitHub

1. Open the Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** →
   **Connect to Git**.
2. Authorise the GitHub account and pick `akhilpal312-debug/Music-`.
3. Set **Production branch** to `main`.
4. Set **Root directory** to `website`.
5. Set **Build command** to `npm run build` and **Build output directory** to `out`.
6. Add the public build variables (`NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`) under **Variables and
   Secrets** for Production and Preview.
7. Add the runtime secrets listed above to the Pages project. (Pages Functions
   read them at request time; build-time `NEXT_PUBLIC_*` variables are inlined
   into the static export.)
8. Save and deploy. Pushes to `main` then deploy automatically; pull requests and
   other branches get preview URLs.

`wrangler.toml` sets `pages_build_output_dir = "out"` and the compatibility date.

### Environment variables

| Name | Where | Used for |
| --- | --- | --- |
| `SUPABASE_URL` | Pages secret | Server-side Supabase REST calls |
| `SUPABASE_SERVICE_ROLE_KEY` | Pages secret | Server-side database writes; never exposed |
| `NEXT_PUBLIC_SUPABASE_URL` | Pages variable | Browser realtime subscription to the single statistics row |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Pages variable | Realtime only |
| `ADMIN_PASSWORD` | Pages secret | `/admin` login |
| `ADMIN_SESSION_SECRET` | Pages secret | Signs the admin session cookie |
| `CRON_SECRET` | Pages secret | Bearer token for `GET /api/github/sync` |
| `GITHUB_TOKEN` | Optional Pages secret | Raises the GitHub API rate limit for release sync |
| `NEXT_PUBLIC_SITE_URL` | Pages variable (optional) | Canonical origin; defaults to `https://comfort-music.pages.dev` |

Without Supabase variables the download counter shows that statistics are
unavailable and the rest of the site continues to work.

## Download statistics

- **Website downloads**: recorded once per client/version/asset type in a two-minute
  bucket by `functions/api/download.ts`. Crawlers, bots and link previews are
  ignored; page views never count.
- **GitHub downloads**: sum of `download_count` on `.apk`/`.aab` assets of published
  releases, read from the GitHub REST API and refreshed whenever `/api/stats` sees
  the cached value is older than 15 minutes. `GET /api/github/sync` with
  `Authorization: Bearer <CRON_SECRET>` forces a refresh; the admin dashboard can
  also trigger it.
- **First app launches**: counted by `/api/first-launch` from the Android app.
- `/admin` is a static client page that signs in through `/api/admin/login` and
  reads `/api/admin/dashboard`. `/robots.txt` disallows `/admin` and `/api/`.

First-launch and updater endpoints in the existing Android source still point at
the old Vercel deployment. They were left untouched to keep the Android app
unchanged. If those endpoints should move to Cloudflare later, change the URLs in
`app/src/main/java/dev/lelonio/square/analytics/FirstLaunch.kt` and
`app/src/main/java/dev/lelonio/square/update/Updater.kt` in a dedicated Android
change and rebuild the APK.

## Releasing a new app version

1. Build the APK and copy it to `website/public/downloads/Comfort-v<version>.apk`.
2. Update `website/lib/apk.json`: `versionName`, `versionCode`, `fileName`, `path`,
   `sizeBytes`, `sizeLabel`, `sha256`, `releaseDate`, `releaseDateISO`,
   `releaseNotes`.
3. Run `npm run build` and check `out/downloads/`.
4. Commit and push `main`; Cloudflare Pages rebuilds and deploys.

Keep `public/_headers` in step if the downloads path changes; it sets
`Content-Disposition: attachment` and the Android package MIME type.

## SEO and Google Search Console

Every public page has a unique title, meta description and canonical URL from
`lib/seo.ts`; `app/sitemap.ts` and `app/robots.ts` generate `/sitemap.xml` and
`/robots.txt`; the home page emits `SoftwareApplication` JSON-LD and the site emits
Open Graph/Twitter metadata.

After the production deploy:

1. Open <https://search.google.com/search-console> and add a **URL prefix** property
   for `https://comfort-music.pages.dev/`.
2. Choose the HTML tag verification method, copy the `google-site-verification`
   meta tag, add it to `metadata.verification.google` in `website/app/layout.tsx`,
   rebuild and redeploy, then click **Verify**.
3. Submit `https://comfort-music.pages.dev/sitemap.xml` under **Sitemaps**.
4. Use **URL Inspection → Request indexing** for the home page and key pages.
   Indexing is not instant; check the report before assuming pages are in Google.

## Attribution

Comfort is a GPL-3.0 fork of the open-source Square player. The footer and legal
pages state that lineage; the site does not claim the inherited source was written
by this project.
