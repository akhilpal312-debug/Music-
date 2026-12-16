import { syncGithubStatistics, type AnalyticsEnv } from "../../_lib/analytics";
import { isAdminRequest } from "../../_lib/admin-auth";
import { json, type FunctionContext } from "../../_lib/http";

export type SyncEnv = AnalyticsEnv & {
  CRON_SECRET?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
};

async function run(env: SyncEnv): Promise<Response> {
  const result = await syncGithubStatistics(env);
  return json(result, result.ok ? 200 : 502);
}

/** Scheduler or admin refresh. The public stats route also refreshes stale data. */
export async function onRequestGet(context: FunctionContext<SyncEnv>): Promise<Response> {
  const { request, env } = context;
  const secret = env.CRON_SECRET ?? "";
  const header = request.headers.get("authorization") ?? "";
  const fromCron = secret.length > 0 && header === `Bearer ${secret}`;
  const authorised = fromCron || (await isAdminRequest(request, env));
  if (!authorised) return json({ ok: false, error: "Not authorised" }, 401);
  return run(env);
}

/** The dashboard's refresh button posts here with its session cookie. */
export async function onRequestPost(context: FunctionContext<SyncEnv>): Promise<Response> {
  const { request, env } = context;
  if (!(await isAdminRequest(request, env))) {
    return json({ ok: false, error: "Not authorised" }, 401);
  }
  return run(env);
}
