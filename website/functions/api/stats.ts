import {
  analyticsConfigured,
  readStatistics,
  syncGithubIfStale,
  type AnalyticsEnv,
  type StatisticsRow,
} from "../_lib/analytics";
import { json, type FunctionContext } from "../_lib/http";

/**
 * Public numbers behind the counter. Only totals leave this route. Per-version
 * figures, event rows and the sync error detail stay behind the admin login.
 */
const MAX_AGE_MS = 15 * 60 * 1000;

function payload(stats: StatisticsRow, warnings: string[]) {
  const syncedAt = stats.github_synced_at ? Date.parse(stats.github_synced_at) : null;
  const githubStale = !syncedAt || Date.now() - syncedAt > MAX_AGE_MS;

  return {
    ok: true,
    totalDownloads: Number(stats.total_downloads) || 0,
    websiteDownloads: Number(stats.website_downloads) || 0,
    githubDownloads: Number(stats.github_downloads) || 0,
    firstLaunches: Number(stats.first_launches) || 0,
    lastUpdated: stats.last_updated,
    githubSyncedAt: stats.github_synced_at,
    githubStale,
    warnings,
  };
}

export async function onRequestGet(context: FunctionContext<AnalyticsEnv>): Promise<Response> {
  const { env } = context;

  if (!analyticsConfigured(env)) {
    return json(
      {
        ok: false,
        error: "The download statistics are not configured yet.",
        totalDownloads: null,
        websiteDownloads: null,
        githubDownloads: null,
        firstLaunches: null,
      },
      503,
    );
  }

  try {
    let stats = await readStatistics(env);
    const warnings: string[] = [];

    const refresh = await syncGithubIfStale(env, stats);
    if (refresh.refreshed && refresh.result.ok) {
      stats = await readStatistics(env);
    } else if (refresh.refreshed && !refresh.result.ok) {
      warnings.push("GitHub could not be reached just now. Showing the last known release counts.");
    }

    if (stats.github_error) {
      warnings.push(
        "The GitHub release counts could not be refreshed. Showing the last known values.",
      );
    }

    return json(payload(stats, warnings));
  } catch (error) {
    console.error("Could not read the download statistics", error);
    return json(
      {
        ok: false,
        error: "The download statistics are temporarily unavailable.",
        totalDownloads: null,
        websiteDownloads: null,
        githubDownloads: null,
        firstLaunches: null,
      },
      503,
    );
  }
}
