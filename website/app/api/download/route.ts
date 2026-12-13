import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { site } from "@/lib/site";
import { analyticsConfigured, recordDownload } from "@/lib/analytics";

/**
 * The download link on the site.
 *
 * One request becomes one counted download, then the browser is sent to the
 * APK itself, so the file is still served as a plain static download and the
 * existing link keeps working. Counters are never touched by page views: only
 * a request to this route counts.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Link previews, crawlers and monitors are not people downloading the app. */
const BOT_PATTERN =
  /bot|crawl|spider|slurp|curl|wget|python|java\/|httpclient|headless|phantom|preview|monitor|uptime|scan|facebookexternalhit|whatsapp|telegram|discord|slack|embedly|pinterest|bing|yandex|ahrefs|semrush|screaming/i;

function clientFingerprint(request: NextRequest, version: string, assetType: string) {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || "unknown";
  const ua = request.headers.get("user-agent") ?? "unknown";
  // The key is stored, the address behind it is not: it only exists to stop a
  // repeated request for the same file inside the same two-minute window from
  // counting twice, and it cannot be turned back into an address.
  const bucket = Math.floor(Date.now() / (2 * 60 * 1000));
  return createHash("sha256")
    .update(`${ip}|${ua}|${version}|${assetType}|${bucket}`)
    .digest("hex");
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const assetType = searchParams.get("type") === "aab" ? "aab" : "apk";
  const requested = searchParams.get("version");
  const version = requested && /^[0-9][0-9A-Za-z.+-]{0,19}$/.test(requested)
    ? requested
    : site.apk.versionName;

  const target = new URL(site.apk.path, request.nextUrl.origin);
  const userAgent = request.headers.get("user-agent") ?? "";
  const isBot = !userAgent || BOT_PATTERN.test(userAgent);

  if (!isBot && analyticsConfigured()) {
    try {
      await recordDownload({
        version,
        assetType,
        eventKey: clientFingerprint(request, version, assetType),
      });
    } catch (error) {
      // A counter that is down must never block the download itself.
      console.error("Could not record the download", error);
    }
  }

  return NextResponse.redirect(target, {
    status: 302,
    headers: { "Cache-Control": "no-store" },
  });
}
