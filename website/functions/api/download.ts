import apk from "../../lib/apk.json";
import {
  analyticsConfigured,
  recordDownload,
  type AnalyticsEnv,
  type AssetType,
} from "../_lib/analytics";
import { clientIp, type FunctionContext } from "../_lib/http";

/**
 * The download link on the site. One request becomes one counted download,
 * then the browser is sent to the APK itself, so the file is still served as
 * a plain static download. Page views never count.
 */

/** Link previews, crawlers and monitors are not people downloading the app. */
const BOT_PATTERN =
  /bot|crawl|spider|slurp|curl|wget|python|java\/|httpclient|headless|phantom|preview|monitor|uptime|scan|facebookexternalhit|whatsapp|telegram|discord|slack|embedly|pinterest|bing|yandex|ahrefs|semrush|screaming/i;

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function clientFingerprint(
  ip: string,
  userAgent: string,
  version: string,
  assetType: string,
): Promise<string> {
  const bucket = Math.floor(Date.now() / (2 * 60 * 1000));
  const data = new TextEncoder().encode(`${ip}|${userAgent}|${version}|${assetType}|${bucket}`);
  return toHex(await crypto.subtle.digest("SHA-256", data));
}

export async function onRequestGet(
  context: FunctionContext<AnalyticsEnv>,
): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const assetType: AssetType = url.searchParams.get("type") === "aab" ? "aab" : "apk";
  const requested = url.searchParams.get("version");
  const version =
    requested && /^[0-9][0-9A-Za-z.+-]{0,19}$/.test(requested) ? requested : apk.versionName;

  const target = new URL(apk.path, url.origin);
  const userAgent = request.headers.get("user-agent") ?? "";
  const isBot = !userAgent || BOT_PATTERN.test(userAgent);

  if (!isBot && analyticsConfigured(env)) {
    try {
      await recordDownload(env, {
        version,
        assetType,
        eventKey: await clientFingerprint(clientIp(request), userAgent, version, assetType),
      });
    } catch (error) {
      // A counter that is down must never block the download itself.
      console.error("Could not record the download", error);
    }
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: target.toString(),
      "Cache-Control": "no-store",
    },
  });
}
