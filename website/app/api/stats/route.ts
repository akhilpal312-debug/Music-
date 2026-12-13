import { NextResponse } from "next/server";
import {
  analyticsConfigured,
  readStatistics,
  syncGithubIfStale,
  type StatisticsRow,
} from "@/lib/analytics";

/**
 * The public numbers behind the counter.
 *
 * Only totals leave this route. Per-version figures, event rows and the sync
 * error detail stay behind the administrator login.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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

export async function GET() {
  if (!analyticsConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: "The download statistics are not configured yet.",
        totalDownloads: null,
        websiteDownloads: null,
        githubDownloads: null,
        firstLaunches: null,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    let stats = await readStatistics();
    const warnings: string[] = [];

    const refresh = await syncGithubIfStale(stats);
    if (refresh.refreshed && refresh.result.ok) {
      stats = await readStatistics();
    } else if (refresh.refreshed && !refresh.result.ok) {
      warnings.push("GitHub could not be reached just now. Showing the last known release counts.");
    }

    if (stats.github_error) {
      warnings.push("The GitHub release counts could not be refreshed. Showing the last known values.");
    }

    return NextResponse.json(payload(stats, warnings), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not read the download statistics", error);
    return NextResponse.json(
      {
        ok: false,
        error: "The download statistics are temporarily unavailable.",
        totalDownloads: null,
        websiteDownloads: null,
        githubDownloads: null,
        firstLaunches: null,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
