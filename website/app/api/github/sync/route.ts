import { NextResponse, type NextRequest } from "next/server";
import { syncGithubStatistics } from "@/lib/analytics";
import { isAdminRequest } from "@/lib/admin-auth";

/**
 * Refresh of the GitHub release counts.
 *
 * Vercel Cron calls this with the secret in the Authorization header. The
 * public statistics route also refreshes when the stored numbers are old, so
 * the counter stays current between cron runs.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function run() {
  const result = await syncGithubStatistics();
  return NextResponse.json(result, {
    status: result.ok ? 200 : 502,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const header = request.headers.get("authorization") ?? "";
  const fromCron = secret.length > 0 && header === `Bearer ${secret}`;
  const authorised = fromCron || (await isAdminRequest());

  if (!authorised) {
    return NextResponse.json({ ok: false, error: "Not authorised" }, { status: 401 });
  }

  return run();
}

/** The dashboard's refresh button posts here with its session cookie. */
export async function POST() {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ ok: false, error: "Not authorised" }, { status: 401 });
  }
  return run();
}
