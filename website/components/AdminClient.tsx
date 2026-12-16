"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Download,
  Github,
  LockKeyhole,
  LogIn,
  LogOut,
  RefreshCw,
  Smartphone,
  TriangleAlert,
} from "lucide-react";
import { site } from "@/lib/site";

type StatisticsRow = {
  website_downloads: number;
  github_downloads: number;
  first_launches: number;
  total_downloads: number;
  last_updated: string;
  github_synced_at: string | null;
  github_error: string | null;
};

type ReleaseRow = {
  release_version: string;
  apk_downloads: number;
  aab_downloads: number;
  other_downloads: number;
  published_at: string | null;
  synced_at: string;
};

type DailyRow = {
  day: string;
  website_downloads: number;
  apk_downloads: number;
  aab_downloads: number;
};

type VersionRow = {
  release_version: string;
  asset_type: string;
  downloads: number;
  last_download: string | null;
};

type DashboardData = {
  totals: StatisticsRow;
  daily: DailyRow[];
  versions: VersionRow[];
  releases: ReleaseRow[];
};

type AdminResponse = {
  ok?: boolean;
  configured?: boolean;
  signedIn?: boolean;
  data?: DashboardData | null;
  error?: string | null;
};

const number = new Intl.NumberFormat("en-US");

function shortDate(iso: string | null) {
  if (!iso) return "never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "unknown";
  return (
    date.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }) + " UTC"
  );
}

function Card({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-silver/70">
        <span className="text-champagne/80">{icon}</span>
        {label}
      </div>
      <p className="mt-3 font-display text-2xl tabular-nums tracking-tight text-pearl">{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-silver/70">{hint}</p> : null}
    </div>
  );
}

function Chart({ days }: { days: DailyRow[] }) {
  const ordered = [...days].reverse();
  const peak = Math.max(1, ...ordered.map((day) => Number(day.website_downloads) || 0));

  if (!ordered.length) {
    return (
      <p className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 text-xs text-silver/70">
        No website downloads have been recorded yet. The chart fills in from the first one.
      </p>
    );
  }

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
      <div className="flex h-36 items-end gap-1">
        {ordered.map((day) => {
          const value = Number(day.website_downloads) || 0;
          const height = Math.max(3, Math.round((value / peak) * 100));
          return (
            <div key={day.day} className="group relative flex h-full flex-1 items-end">
              <div
                className="w-full rounded-t bg-gradient-to-t from-champagne/25 to-champagne/80 transition group-hover:from-champagne/40 group-hover:to-champagne"
                style={{ height: `${height}%` }}
              />
              <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-white/10 bg-ink-950 px-2 py-1 text-[10px] text-pearl group-hover:block">
                {day.day}: {value}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex justify-between text-[10px] uppercase tracking-[0.14em] text-silver/50">
        <span>{ordered[0]?.day}</span>
        <span>{ordered[ordered.length - 1]?.day}</span>
      </div>
    </div>
  );
}

function VersionTable({ rows }: { rows: VersionRow[] }) {
  if (!rows.length) {
    return (
      <p className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 text-xs text-silver/70">
        No website downloads yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
      <table className="w-full min-w-[560px] text-left text-xs">
        <thead className="bg-white/[0.03] text-[10px] uppercase tracking-[0.14em] text-silver/60">
          <tr>
            <th className="px-4 py-3 font-medium">Version</th>
            <th className="px-4 py-3 font-medium">File</th>
            <th className="px-4 py-3 text-right font-medium">Downloads</th>
            <th className="px-4 py-3 text-right font-medium">Last download</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] text-silver">
          {rows.map((row) => (
            <tr key={`${row.release_version}-${row.asset_type}`}>
              <td className="px-4 py-3 text-pearl">{row.release_version}</td>
              <td className="px-4 py-3 uppercase tracking-wide text-silver/80">{row.asset_type}</td>
              <td className="px-4 py-3 text-right tabular-nums text-pearl">
                {number.format(Number(row.downloads) || 0)}
              </td>
              <td className="px-4 py-3 text-right text-silver/70">{shortDate(row.last_download)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReleaseTable({ releases }: { releases: ReleaseRow[] }) {
  if (!releases.length) {
    return (
      <p className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 text-xs text-silver/70">
        No GitHub release counts yet. Use Sync GitHub to fetch them.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
      <table className="w-full min-w-[620px] text-left text-xs">
        <thead className="bg-white/[0.03] text-[10px] uppercase tracking-[0.14em] text-silver/60">
          <tr>
            <th className="px-4 py-3 font-medium">Release</th>
            <th className="px-4 py-3 text-right font-medium">APK</th>
            <th className="px-4 py-3 text-right font-medium">AAB</th>
            <th className="px-4 py-3 text-right font-medium">Other assets</th>
            <th className="px-4 py-3 text-right font-medium">Published</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] text-silver">
          {releases.map((release) => (
            <tr key={release.release_version}>
              <td className="px-4 py-3 text-pearl">{release.release_version}</td>
              <td className="px-4 py-3 text-right tabular-nums">
                {number.format(Number(release.apk_downloads) || 0)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums">
                {number.format(Number(release.aab_downloads) || 0)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-silver/70">
                {number.format(Number(release.other_downloads) || 0)}
              </td>
              <td className="px-4 py-3 text-right text-silver/70">
                {shortDate(release.published_at)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LoginScreen({
  configured,
  onSignedIn,
}: {
  configured: boolean;
  onSignedIn: () => void;
}) {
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
      onSignedIn();
    } catch {
      setError("The server could not be reached.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container-x flex min-h-screen max-w-3xl flex-col justify-center pb-20 pt-16">
      <Link
        href="/"
        className="absolute left-5 top-7 inline-flex items-center gap-2 text-xs text-silver transition hover:text-pearl sm:left-8"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to {site.name}
      </Link>

      {!configured ? (
        <div className="mx-auto w-full max-w-md rounded-3xl border border-amber-300/20 bg-amber-300/[0.06] p-7 text-sm text-amber-100/90">
          Set <code className="font-mono">ADMIN_PASSWORD</code> and{" "}
          <code className="font-mono">ADMIN_SESSION_SECRET</code> in the Cloudflare Pages environment,
          then reload this page.
        </div>
      ) : (
        <form
          onSubmit={submit}
          className="mx-auto w-full max-w-sm rounded-3xl border border-white/10 bg-white/[0.04] p-7 backdrop-blur-xl"
        >
          <span className="grid h-11 w-11 place-items-center rounded-2xl border border-champagne/25 bg-champagne/10 text-champagne">
            <LockKeyhole className="h-5 w-5" />
          </span>
          <h1 className="mt-5 font-display text-2xl tracking-tight text-pearl">
            {site.name} analytics
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-silver">
            This dashboard is private. Enter the administrator password to continue.
          </p>
          <label htmlFor="admin-password" className="mt-6 block text-[10px] uppercase tracking-[0.16em] text-silver/70">
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            className="mt-2 w-full rounded-xl border border-white/10 bg-ink-950/60 px-4 py-2.5 text-sm text-pearl outline-none transition focus:border-champagne/50"
          />
          {error ? <p className="mt-3 text-xs text-rose-300">{error}</p> : null}
          <button type="submit" disabled={busy} className="btn-primary mt-5 w-full py-3 disabled:opacity-60">
            <LogIn className="h-4 w-4" />
            {busy ? "Checking…" : "Sign in"}
          </button>
        </form>
      )}
    </main>
  );
}

export function AdminClient() {
  const [session, setSession] = useState<AdminResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"sync" | "logout" | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      const json = (await res.json()) as AdminResponse;
      if (!res.ok) throw new Error(json.error ?? "The dashboard could not be loaded.");
      setSession(json);
      setLoadError(null);
    } catch (failure) {
      setLoadError(
        failure instanceof Error ? failure.message : "The dashboard could not be loaded.",
      );
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  async function sync() {
    setBusy("sync");
    setNote(null);
    try {
      const res = await fetch("/api/github/sync", { method: "POST" });
      const json = (await res.json()) as { ok?: boolean; total?: number; error?: string };
      setNote(json.ok ? "GitHub release counts refreshed." : json.error ?? "Refresh failed.");
      await loadSession();
    } catch {
      setNote("The sync request failed.");
    } finally {
      setBusy(null);
    }
  }

  async function logout() {
    setBusy("logout");
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => undefined);
    setSession(null);
    setBusy(null);
    await loadSession();
  }

  if (!session) {
    return (
      <main className="container-x flex min-h-screen max-w-5xl flex-col items-center justify-center pb-20 pt-28">
        <Link
          href="/"
          className="absolute left-5 top-7 inline-flex items-center gap-2 text-xs text-silver transition hover:text-pearl sm:left-8"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {site.name}
        </Link>
        {loadError ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <TriangleAlert className="h-5 w-5 text-amber-200/80" />
            <p className="text-sm text-pearl">The analytics dashboard could not be reached.</p>
            <p className="max-w-sm text-xs text-silver/70">{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setLoadError(null);
                void loadSession();
              }}
              className="btn-ghost px-4 py-2 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Try again
            </button>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-silver">
            <RefreshCw className="h-4 w-4 animate-spin" /> Checking your session…
          </p>
        )}
      </main>
    );
  }

  if (!session.configured) {
    return <LoginScreen configured={false} onSignedIn={() => void loadSession()} />;
  }

  if (!session.signedIn) {
    return <LoginScreen configured onSignedIn={() => void loadSession()} />;
  }

  const data = session.data ?? null;
  const error = session.error ?? null;

  const website = Number(data?.totals.website_downloads ?? 0);
  const github = Number(data?.totals.github_downloads ?? 0);
  const launches = Number(data?.totals.first_launches ?? 0);
  const total = Number(data?.totals.total_downloads ?? 0);
  const daily = data?.daily ?? [];
  const week = daily.slice(0, 7).reduce((sum, day) => sum + Number(day.website_downloads || 0), 0);
  const month = daily.reduce((sum, day) => sum + Number(day.website_downloads || 0), 0);
  const apk = (data?.versions ?? [])
    .filter((row) => row.asset_type === "apk")
    .reduce((sum, row) => sum + Number(row.downloads || 0), 0);
  const aab = (data?.versions ?? [])
    .filter((row) => row.asset_type === "aab")
    .reduce((sum, row) => sum + Number(row.downloads || 0), 0);

  return (
    <main className="container-x max-w-5xl pb-20 pt-16 sm:pt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/"
            className="mb-5 inline-flex items-center gap-2 text-xs text-silver transition hover:text-pearl"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {site.name}
          </Link>
          <p className="text-[10px] uppercase tracking-[0.2em] text-champagne/80">Private dashboard</p>
          <h1 className="mt-2 font-display text-3xl tracking-tight text-pearl">
            Comfort download analytics
          </h1>
          <p className="mt-1 text-xs text-silver">
            Last statistics update {shortDate(data?.totals.last_updated ?? null)} · GitHub release
            counts synced {shortDate(data?.totals.github_synced_at ?? null)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {note ? <span className="mr-1 text-[11px] text-silver/80">{note}</span> : null}
          <button
            type="button"
            onClick={sync}
            disabled={busy !== null}
            className="btn-ghost px-4 py-2 text-xs disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy === "sync" ? "animate-spin" : ""}`} />
            Sync GitHub
          </button>
          <button
            type="button"
            onClick={logout}
            disabled={busy !== null}
            className="btn-ghost px-4 py-2 text-xs disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </div>

      {error ? (
        <p className="mt-6 rounded-2xl border border-rose-300/25 bg-rose-300/[0.07] px-5 py-3 text-xs text-rose-100">
          {error}
        </p>
      ) : null}

      {data?.totals.github_error ? (
        <p className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] px-5 py-3 text-xs text-amber-100/90">
          Last GitHub sync problem: {data.totals.github_error}
        </p>
      ) : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          icon={<Download className="h-3.5 w-3.5" />}
          label="Total downloads"
          value={number.format(total)}
          hint="Website plus GitHub release assets"
        />
        <Card
          icon={<Activity className="h-3.5 w-3.5" />}
          label="Website download events"
          value={number.format(website)}
          hint={`${number.format(apk)} APK · ${number.format(aab)} AAB`}
        />
        <Card
          icon={<Github className="h-3.5 w-3.5" />}
          label="GitHub release downloads"
          value={number.format(github)}
          hint="From the release asset download_count"
        />
        <Card
          icon={<Smartphone className="h-3.5 w-3.5" />}
          label="First app launches"
          value={number.format(launches)}
          hint="Installations, not people"
        />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Card
          label="Website downloads, last 7 days"
          value={number.format(week)}
          icon={<Activity className="h-3.5 w-3.5" />}
        />
        <Card
          label="Website downloads, last 30 days"
          value={number.format(month)}
          icon={<Activity className="h-3.5 w-3.5" />}
        />
      </div>

      <section className="mt-10">
        <h2 className="text-sm font-medium text-pearl">Daily website downloads</h2>
        <p className="mb-4 mt-1 text-[11px] text-silver/70">Last 30 days, in UTC.</p>
        <Chart days={daily} />
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-medium text-pearl">Downloads by release version</h2>
        <p className="mb-4 mt-1 text-[11px] text-silver/70">
          Website events only. GitHub totals per release are below.
        </p>
        <VersionTable rows={data?.versions ?? []} />
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-medium text-pearl">GitHub release assets</h2>
        <p className="mb-4 mt-1 text-[11px] text-silver/70">
          Read from the official GitHub releases API and cached on the server.
        </p>
        <ReleaseTable releases={data?.releases ?? []} />
      </section>
    </main>
  );
}
