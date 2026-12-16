import { ADMIN_COOKIE } from "../../_lib/config";
import { cookieHeader, isHttps, json, type FunctionContext } from "../../_lib/http";

export async function onRequestPost(context: FunctionContext): Promise<Response> {
  return json({ ok: true }, 200, {
    "Set-Cookie": cookieHeader(ADMIN_COOKIE, "", {
      maxAge: 0,
      secure: isHttps(context.request),
    }),
  });
}
