import { ADMIN_COOKIE, ADMIN_SESSION_MS } from "./config";
import { parseCookies } from "./http";

export type AdminEnv = {
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
};

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function secret(env: AdminEnv): string {
  return env.ADMIN_SESSION_SECRET || env.ADMIN_PASSWORD || "";
}

export function adminConfigured(env: AdminEnv): boolean {
  return Boolean(env.ADMIN_PASSWORD && secret(env));
}

async function hmacHex(value: string, keyText: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(keyText),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return toHex(signature);
}

export async function createAdminToken(env: AdminEnv, now = Date.now()): Promise<string> {
  const expires = String(now + ADMIN_SESSION_MS);
  return `${expires}.${await hmacHex(expires, secret(env))}`;
}

export async function verifyAdminToken(
  env: AdminEnv,
  token: string | undefined,
): Promise<boolean> {
  if (!token || !secret(env)) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !signature) return false;
  const expected = await hmacHex(expires, secret(env));
  if (!safeEqual(signature, expected)) return false;
  return Number(expires) > Date.now();
}

export async function checkAdminPassword(env: AdminEnv, input: string): Promise<boolean> {
  const expected = env.ADMIN_PASSWORD ?? "";
  if (!expected) return false;
  // Comparing digests keeps the comparison the same length for every input.
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(input)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  return safeEqual(toHex(a), toHex(b));
}

export async function isAdminRequest(request: Request, env: AdminEnv): Promise<boolean> {
  const cookie = parseCookies(request.headers.get("cookie"))[ADMIN_COOKIE];
  return verifyAdminToken(env, cookie);
}
