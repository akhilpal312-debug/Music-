import { site } from "@/lib/site";

/**
 * Server-only access to the download statistics.
 *
 * Everything here talks to Supabase over its REST API with the service-role
 * key, so no database key ever reaches the browser except the publishable key,
 * which is what the realtime subscription in the counter uses. That key can
 * only read the single statistics row: every other table has row level
 * security on and no policy that lets a browser in.
 */

const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

/** How old the GitHub numbers may get before a refresh is due. */
const GITHUB_MAX_AGE_MS = 15 * 60 * 1000;
/** The shortest gap between two refresh attempts on one server instance. */
const GITHUB_RETRY_MS = 5 * 60 * 1000;

export type AssetType = "apk" | "aab";
export type DownloadSource = "website" | "app";

export type StatisticsRow = {
  website_downloads: number;
  github_downloads: number;
  first_launches: number;
  total_downloads: number;
  last_updated: string;
  github_synced_at: string | null;
  github_error: string | null;
};

export type ReleaseRow = {
  release_version: string;
  apk_downloads: number;
  aab_downloads: number;
  other_downloads: number;
  published_at: string | null;
  synced_at: string;
};

export function analyticsConfigured() {
  return Boolean(SUPABASE_URL && SERVICE_KEY);
}

function restUrl(path: string) {
  return `${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/${path}`;
}

function headers(extra: Record<string, string> = {}) {
  return {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(restUrl(path), {
    ...init,
    headers: headers((init.headers as Record<string, string>) ?? {}),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Supabase ${res.status}: ${body.slice(0, 300)}`);
  }
  return res;
}

/** One website download. The unique event key makes a retry a no-op. */
export async function recordDownload(input: {
  version: string;
  assetType: AssetType;
  eventKey: string;
}) {
  await rest("download_events", {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=ignore-duplicates" },
    body: JSON.stringify({
      source: "website",
      release_version: input.version,
      asset_type: input.assetType,
      event_key: input.eventKey,
    }),
  });
}

/** One first app launch per installation. A repeat install id is ignored. */
export async function recordFirstLaunch(installId: string, appVersion: string | null) {
  await rest("first_launches?on_conflict=install_id", {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=ignore-duplicates" },
    body: JSON.stringify({ install_id: installId, app_version: appVersion }),
  });
}

export async function readStatistics(): Promise<StatisticsRow> {
  const res = await rest(
    "download_statistics?select=website_downloads,github_downloads,first_launches,total_downloads,last_updated,github_synced_at,github_error&id=eq.1",
  );
  const rows = (await res.json()) as StatisticsRow[];
  if (!rows.length) throw new Error("download_statistics row is missing");
  return rows[0];
}

export async function readReleases(): Promise<ReleaseRow[]> {
  const res = await rest(
    "github_releases?select=release_version,apk_downloads,aab_downloads,other_downloads,published_at,synced_at&order=published_at.desc.nullslast",
  );
  return (await res.json()) as ReleaseRow[];
}

export type DailyRow = {
  day: string;
  website_downloads: number;
  apk_downloads: number;
  aab_downloads: number;
};

export type VersionRow = {
  release_version: string;
  asset_type: string;
  downloads: number;
  last_download: string | null;
};

export async function readDaily(limit = 30): Promise<DailyRow[]> {
  const res = await rest(
    `download_daily?select=day,website_downloads,apk_downloads,aab_downloads&order=day.desc&limit=${limit}`,
  );
  return (await res.json()) as DailyRow[];
}

export async function readByVersion(): Promise<VersionRow[]> {
  const res = await rest(
    "downloads_by_version?select=release_version,asset_type,downloads,last_download&order=downloads.desc",
  );
  return (await res.json()) as VersionRow[];
}

type GithubRelease = {
  tag_name: string;
  draft: boolean;
  published_at: string | null;
  assets: { name: string; download_count: number }[];
};

/**
 * Reads the release assets from the official GitHub API and stores the counts.
 *
 * Only real asset download counts are used: stars, forks, clones and the
 * source ZIPs GitHub attaches to every release are all ignored on purpose,
 * because none of them is an APK someone installed.
 */
export async function syncGithubStatistics() {
  const token = process.env.GITHUB_TOKEN;
  const [owner, repo] = repoParts();
  const endpoint = `https://api.github.com/repos/${owner}/${repo}/releases?per_page=100`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": `${site.name}-download-counter`,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: "no-store",
    });

    if (!res.ok) throw new Error(`GitHub ${res.status} ${res.statusText}`);

    const releases = (await res.json()) as GithubRelease[];
    if (!Array.isArray(releases)) throw new Error("GitHub returned an unexpected payload");

    const rows = releases
      .filter((release) => !release.draft)
      .map((release) => {
        let apk = 0;
        let aab = 0;
        let other = 0;
        for (const asset of release.assets ?? []) {
          const count = Number(asset.download_count) || 0;
          const name = (asset.name ?? "").toLowerCase();
          if (name.endsWith(".apk")) apk += count;
          else if (name.endsWith(".aab")) aab += count;
          else other += count;
        }
        return {
          release_version: release.tag_name.replace(/^v/i, ""),
          apk_downloads: apk,
          aab_downloads: aab,
          other_downloads: other,
          published_at: release.published_at,
          synced_at: new Date().toISOString(),
        };
      });

    if (rows.length) {
      await rest("github_releases?on_conflict=release_version", {
        method: "POST",
        headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
        body: JSON.stringify(rows),
      });
    }

    const total = rows.reduce((sum, row) => sum + row.apk_downloads + row.aab_downloads, 0);

    await rest("download_statistics?id=eq.1", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        github_downloads: total,
        github_synced_at: new Date().toISOString(),
        github_error: null,
        last_updated: new Date().toISOString(),
      }),
    });

    return { ok: true as const, total, releases: rows.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : "GitHub sync failed";
    await rest("download_statistics?id=eq.1", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ github_error: message.slice(0, 300) }),
    }).catch(() => undefined);
    return { ok: false as const, error: message };
  }
}

function repoParts(): [string, string] {
  const match = site.repo.match(/github\.com\/([^/]+)\/([^/]+)/);
  if (!match) throw new Error("The repository URL is not a GitHub URL");
  return [match[1], match[2].replace(/\.git$/, "")];
}

let lastAttempt = 0;

/** Refreshes GitHub when the stored numbers are old, at most every five minutes. */
export async function syncGithubIfStale(current: StatisticsRow) {
  const syncedAt = current.github_synced_at ? Date.parse(current.github_synced_at) : 0;
  const stale = !syncedAt || Date.now() - syncedAt > GITHUB_MAX_AGE_MS;
  if (!stale) return { refreshed: false as const };
  if (Date.now() - lastAttempt < GITHUB_RETRY_MS) return { refreshed: false as const };

  lastAttempt = Date.now();
  const result = await syncGithubStatistics();
  return { refreshed: true as const, result };
}
