import {
  adminConfigured,
  checkAdminPassword,
  createAdminToken,
  type AdminEnv,
} from "../../_lib/admin-auth";
import { ADMIN_COOKIE, ADMIN_SESSION_SECONDS } from "../../_lib/config";
import { cookieHeader, isHttps, json, type FunctionContext } from "../../_lib/http";

/** Signs the developer in with the administrator password. */
export async function onRequestPost(context: FunctionContext<AdminEnv>): Promise<Response> {
  const { request, env } = context;

  if (!adminConfigured(env)) {
    return json(
      { ok: false, error: "The administrator password is not set on the server." },
      503,
    );
  }

  let body: { password?: unknown };
  try {
    body = (await request.json()) as { password?: unknown };
  } catch {
    return json({ ok: false, error: "Invalid request." }, 400);
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (!(await checkAdminPassword(env, password))) {
    // A short pause makes a guessing loop expensive.
    await new Promise((resolve) => setTimeout(resolve, 600));
    return json({ ok: false, error: "That password is not correct." }, 401);
  }

  const token = await createAdminToken(env);
  return json({ ok: true }, 200, {
    "Set-Cookie": cookieHeader(ADMIN_COOKIE, token, {
      maxAge: ADMIN_SESSION_SECONDS,
      secure: isHttps(request),
    }),
  });
}
