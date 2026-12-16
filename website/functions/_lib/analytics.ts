import {
  GITHUB_MAX_AGE_MS,
  GITHUB_RETRY_MS,
  REPO,
} from "./config";

/**
 * Server-only access to the download statistics from Cloudflare Pages
 * Functions. It talks to Supabase over its REST API with the service-role
 * key. That key stays in the Pages environment and never reaches the browser.
 */

export type AnalyticsEnv = {
  SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  GITHUB_TOKEN?: string;
};

export type AssetType = "apk" | "aab";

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

function supabaseUrl(env: AnalyticsEnv): string {
  return (env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
}

function serviceKey(env: AnalyticsEnv): string {
  return env.SUPABASE_SERVICE_ROLE_KEY ?? "";
}

export function analyticsConfigured(env: AnalyticsEnv): boolean {
  return Boolean(supabaseUrl(env) && serviceKey(env));
}

async function rest(
  env: AnalyticsEnv,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const base = supabaseUrl(env);
  const key = serviceKey(env);
  if (!base || !key) throw new Error("Supabase is not configured on this deployment.");

  const res = await fetch(`${base}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init.headers as Record<string, string> | undefined),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Supabase ${res.status}: ${body.slice(0, 300)}`);
  }
  return res;
}

/** One website download. The unique event key makes a retry a no-op. */
export async function recordDownload(
  env: AnalyticsEnv,
  input: { version: string; assetType: AssetType; eventKey: string },
): Promise<void> {
  await rest(env, "download_events", {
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
export async function recordFirstLaunch(
  env: AnalyticsEnv,
  installId: string,
  appVersion: string | null,
): Promise<void> {
  await rest(env, "first_launches?on_conflict=install_id", {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=ignore-duplicates" },
    body: JSON.stringify({ install_id: installId, app_version: appVersion }),
  });
}

export async function readStatistics(env: AnalyticsEnv): Promise<StatisticsRow> {
  const res = await rest(
    env,
    "download_statistics?select=website_downloads,github_downloads,first_launches,total_downloads,last_updated,github_synced_at,github_error&id=eq.1",
  );
  const rows = (await res.json()) as StatisticsRow[];
  if (!rows.length) throw new Error("download_statistics row is missing");
  return rows[0];
}

export async function readReleases(env: AnalyticsEnv): Promise<ReleaseRow[]> {
  const res = await rest(
    env,
    "github_releases?select=release_version,apk_downloads,aab_downloads,other_downloads,published_at,synced_at&order=published_at.desc.nullslast",
  );
  return (await res.json()) as ReleaseRow[];
}

export async function readDaily(env: AnalyticsEnv, limit = 30): Promise<DailyRow[]> {
  const res = await rest(
    env,
    `download_daily?select=day,website_downloads,apk_downloads,aab_downloads&order=day.desc&limit=${limit}`,
  );
  return (await res.json()) as DailyRow[];
}

export async function readByVersion(env: AnalyticsEnv): Promise<VersionRow[]> {
  const res = await rest(
    env,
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

export type SyncResult =
  | { ok: true; total: number; releases: number }
  | { ok: false; error: string };

/**
 * Reads release assets from the official GitHub API and stores the counts.
 * Only APK and AAB download_count values are counted; stars, forks, clones and
 * the source ZIPs GitHub attaches to every release are ignored.
 */
export async function syncGithubStatistics(env: AnalyticsEnv): Promise<SyncResult> {
  const endpoint = `https://api.github.com/repos/${REPO.owner}/${REPO.repo}/releases?per_page=100`;

  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      // GitHub rejects requests without a User-Agent header.
      "User-Agent": "Comfort-Music-download-counter",
    };
    if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;

    const res = await fetch(endpoint, { headers, cache: "no-store" });
    if (!res.ok) throw new Error(`GitHub ${res.status} ${res.statusText}`);

    const releases = (await res.json()) as GithubRelease[];
    if (!Array.isArray(releases)) throw new Error("GitHub returned an unexpected payload");

    const now = new Date().toISOString();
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
          synced_at: now,
        };
      });

    if (rows.length) {
      await rest(env, "github_releases?on_conflict=release_version", {
        method: "POST",
        headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
        body: JSON.stringify(rows),
      });
    }

    const total = rows.reduce((sum, row) => sum + row.apk_downloads + row.aab_downloads, 0);

    await rest(env, "download_statistics?id=eq.1", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        github_downloads: total,
        github_synced_at: now,
        github_error: null,
        last_updated: now,
      }),
    });

    return { ok: true, total, releases: rows.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : "GitHub sync failed";
    await rest(env, "download_statistics?id=eq.1", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ github_error: message.slice(0, 300) }),
    }).catch(() => undefined);
    return { ok: false, error: message };
  }
}

let lastAttempt = 0;

/** Refreshes GitHub when the stored numbers are old, at most every five minutes. */
export async function syncGithubIfStale(
  env: AnalyticsEnv,
  current: StatisticsRow,
): Promise<{ refreshed: false } | { refreshed: true; result: SyncResult }> {
  const syncedAt = current.github_synced_at ? Date.parse(current.github_synced_at) : 0;
  const stale = !syncedAt || Date.now() - syncedAt > GITHUB_MAX_AGE_MS;
  if (!stale) return { refreshed: false };
  if (Date.now() - lastAttempt < GITHUB_RETRY_MS) return { refreshed: false };

  lastAttempt = Date.now();
  const result = await syncGithubStatistics(env);
  return { refreshed: true, result };
}
