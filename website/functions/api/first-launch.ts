import {
  analyticsConfigured,
  recordFirstLaunch,
  type AnalyticsEnv,
} from "../_lib/analytics";
import { json, type FunctionContext } from "../_lib/http";

/**
 * One anonymous report from an install of the app, sent the first time it is
 * opened. The installation id is random, made on the device, and is the only
 * thing kept: no account, no email, no advertising id.
 */
const INSTALL_ID = /^[0-9a-zA-Z-]{8,64}$/;

export async function onRequestPost(
  context: FunctionContext<AnalyticsEnv>,
): Promise<Response> {
  const { request, env } = context;
  if (!analyticsConfigured(env)) {
    return json({ ok: false }, 503);
  }

  let body: { installId?: unknown; version?: unknown };
  try {
    body = (await request.json()) as { installId?: unknown; version?: unknown };
  } catch {
    return json({ ok: false, error: "Invalid JSON" }, 400);
  }

  const installId = typeof body.installId === "string" ? body.installId.trim() : "";
  if (!INSTALL_ID.test(installId)) {
    return json({ ok: false, error: "Invalid installation id" }, 400);
  }

  const version =
    typeof body.version === "string" && /^[0-9][0-9A-Za-z.+-]{0,19}$/.test(body.version)
      ? body.version
      : null;

  try {
    await recordFirstLaunch(env, installId, version);
    return json({ ok: true });
  } catch (error) {
    console.error("Could not record the first launch", error);
    return json({ ok: false }, 500);
  }
}
