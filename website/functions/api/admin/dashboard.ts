import {
  analyticsConfigured,
  readByVersion,
  readDaily,
  readReleases,
  readStatistics,
  type AnalyticsEnv,
  type DailyRow,
  type ReleaseRow,
  type StatisticsRow,
  type VersionRow,
} from "../../_lib/analytics";
import { adminConfigured, isAdminRequest, type AdminEnv } from "../../_lib/admin-auth";
import { json, type FunctionContext } from "../../_lib/http";

type Env = AnalyticsEnv & AdminEnv;

type Dashboard = {
  totals: StatisticsRow;
  daily: DailyRow[];
  versions: VersionRow[];
  releases: ReleaseRow[];
};

async function loadDashboard(
  env: AnalyticsEnv,
): Promise<{ data?: Dashboard; error?: string }> {
  if (!analyticsConfigured(env)) {
    return { error: "The Supabase project is not configured on this deployment." };
  }
  try {
    const [totals, daily, versions, releases] = await Promise.all([
      readStatistics(env),
      readDaily(env, 30),
      readByVersion(env),
      readReleases(env),
    ]);
    return { data: { totals, daily, versions, releases } };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "The database could not be read." };
  }
}

export async function onRequestGet(context: FunctionContext<Env>): Promise<Response> {
  const { request, env } = context;
  const configured = adminConfigured(env);
  if (!configured) {
    return json({ ok: true, configured: false, signedIn: false });
  }
  if (!(await isAdminRequest(request, env))) {
    return json({ ok: true, configured: true, signedIn: false });
  }

  const { data, error } = await loadDashboard(env);
  return json({ ok: true, configured: true, signedIn: true, data: data ?? null, error: error ?? null });
}
