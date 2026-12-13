import { NextResponse, type NextRequest } from "next/server";
import { analyticsConfigured, recordFirstLaunch } from "@/lib/analytics";

/**
 * One anonymous report from an install of the app, sent the first time it is
 * opened. The installation id is random, made on the device, and is the only
 * thing kept: no account, no email, no advertising id.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const INSTALL_ID = /^[0-9a-zA-Z-]{8,64}$/;

export async function POST(request: NextRequest) {
  if (!analyticsConfigured()) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  let body: { installId?: unknown; version?: unknown };
  try {
    body = (await request.json()) as { installId?: unknown; version?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const installId = typeof body.installId === "string" ? body.installId.trim() : "";
  if (!INSTALL_ID.test(installId)) {
    return NextResponse.json({ ok: false, error: "Invalid installation id" }, { status: 400 });
  }

  const version =
    typeof body.version === "string" && /^[0-9][0-9A-Za-z.+-]{0,19}$/.test(body.version)
      ? body.version
      : null;

  try {
    await recordFirstLaunch(installId, version);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not record the first launch", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
