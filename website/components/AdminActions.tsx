"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LogIn, LogOut, RefreshCw } from "lucide-react";

export function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Sign in failed.");
        return;
      }
      router.refresh();
    } catch {
      setError("The server could not be reached.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mx-auto mt-24 w-full max-w-sm rounded-3xl border border-white/10 bg-white/[0.04] p-7 backdrop-blur-xl"
    >
      <h1 className="font-display text-2xl tracking-tight text-pearl">Comfort analytics</h1>
      <p className="mt-2 text-xs leading-relaxed text-silver">
        This dashboard is private. Enter the administrator password to continue.
      </p>
      <label className="mt-6 block text-[10px] uppercase tracking-[0.16em] text-silver/70">
        Password
      </label>
      <input
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="current-password"
        required
        className="mt-2 w-full rounded-xl border border-white/10 bg-ink-950/60 px-4 py-2.5 text-sm text-pearl outline-none transition focus:border-champagne/50"
      />
      {error && <p className="mt-3 text-xs text-rose-300">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary mt-5 w-full py-3">
        <LogIn className="h-4 w-4" />
        {busy ? "Checking…" : "Sign in"}
      </button>
    </form>
  );
}

export function AdminActions() {
  const router = useRouter();
  const [busy, setBusy] = useState<"sync" | "logout" | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function sync() {
    setBusy("sync");
    setNote(null);
    try {
      const res = await fetch("/api/github/sync", { method: "POST" });
      const json = (await res.json()) as { ok?: boolean; total?: number; error?: string };
      setNote(json.ok ? "GitHub release counts refreshed." : json.error ?? "Refresh failed.");
      router.refresh();
    } catch {
      setNote("The sync request failed.");
    } finally {
      setBusy(null);
    }
  }

  async function logout() {
    setBusy("logout");
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => undefined);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {note && <span className="mr-1 text-[11px] text-silver/80">{note}</span>}
      <button
        type="button"
        onClick={sync}
        disabled={busy !== null}
        className="btn-ghost px-4 py-2 text-xs"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${busy === "sync" ? "animate-spin" : ""}`} />
        Sync GitHub
      </button>
      <button
        type="button"
        onClick={logout}
        disabled={busy !== null}
        className="btn-ghost px-4 py-2 text-xs"
      >
        <LogOut className="h-3.5 w-3.5" />
        Sign out
      </button>
    </div>
  );
}
