import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Download, Github, Smartphone, Activity } from "lucide-react";
import { AdminActions, AdminLogin } from "@/components/AdminActions";
import {
  analyticsConfigured,
  readByVersion,
  readDaily,
  readReleases,
  readStatistics,
  type DailyRow,
  type ReleaseRow,
  type StatisticsRow,
  type VersionRow,
} from "@/lib/analytics";
import { adminConfigured, isAdminRequest } from "@/lib/admin-auth";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Download analytics",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const number = new Intl.NumberFormat("en-US");

function shortDate(iso: string | null) {
  if (!iso) return "never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "unknown";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }) + " UTC";
}

function Card({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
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
      {hint && <p className="mt-1 text-[11px] text-silver/70">{hint}</p>}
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
            <div key={day.day} className="group relative flex-1">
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

function Rows({ rows }: { rows: VersionRow[] }) {
  if (!rows.length) {
    return (
      <p className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 text-xs text-silver/70">
        No website downloads yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
      <table className="w-full text-left text-xs">
        <thead className="bg-white/[0.03] text-[10px] uppercase tracking-[0.14em] text-silver/60">
          <tr>
            <th className="px-4 py-3 font-medium">Version</th>
            <th className="px-4 py-3 font-medium">File</th>
            <th className="px-4 py-3 font-medium text-right">Downloads</th>
            <th className="px-4 py-3 font-medium text-right">Last download</th>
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
      <table className="w-full text-left text-xs">
        <thead className="bg-white/[0.03] text-[10px] uppercase tracking-[0.14em] text-silver/60">
          <tr>
            <th className="px-4 py-3 font-medium">Release</th>
            <th className="px-4 py-3 font-medium text-right">APK</th>
            <th className="px-4 py-3 font-medium text-right">AAB</th>
            <th className="px-4 py-3 font-medium text-right">Other assets</th>
            <th className="px-4 py-3 font-medium text-right">Published</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] text-silver">
          {releases.map((release) => (
            <tr key={release.release_version}>
              <td className="px-4 py-3 text-pearl">{release.release_version}</td>
              <td className="px-4 py-3 text-right tabular-nums">{number.format(Number(release.apk_downloads) || 0)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{number.format(Number(release.aab_downloads) || 0)}</td>
              <td className="px-4 py-3 text-right tabular-nums text-silver/70">
                {number.format(Number(release.other_downloads) || 0)}
              </td>
              <td className="px-4 py-3 text-right text-silver/70">{shortDate(release.published_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Dashboard = {
  totals: StatisticsRow;
  daily: DailyRow[];
  versions: VersionRow[];
  releases: ReleaseRow[];
};

async function loadDashboard(): Promise<{ data?: Dashboard; error?: string }> {
  if (!analyticsConfigured()) {
    return { error: "The Supabase project is not configured on this deployment." };
  }
  try {
    const [totals, daily, versions, releases] = await Promise.all([
      readStatistics(),
      readDaily(30),
      readByVersion(),
      readReleases(),
    ]);
    return { data: { totals, daily, versions, releases } };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "The database could not be read." };
  }
}

export default async function AdminPage() {
  const signedIn = await isAdminRequest();

  if (!signedIn) {
    return (
      <main className="container-x max-w-3xl pb-20 pt-28">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs text-silver transition hover:text-pearl"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {site.name}
        </Link>
        {!adminConfigured() ? (
          <div className="mx-auto mt-24 max-w-sm rounded-3xl border border-amber-300/20 bg-amber-300/[0.06] p-7 text-sm text-amber-100/90">
            Set <code className="font-mono">ADMIN_PASSWORD</code> and{" "}
            <code className="font-mono">ADMIN_SESSION_SECRET</code> in the deployment environment,
            then reload this page.
          </div>
        ) : (
          <AdminLogin />
        )}
      </main>
    );
  }

  const { data, error } = await loadDashboard();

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
    <main className="container-x max-w-5xl pb-20 pt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-champagne/80">Private dashboard</p>
          <h1 className="mt-2 font-display text-3xl tracking-tight text-pearl">
            Comfort download analytics
          </h1>
          <p className="mt-1 text-xs text-silver">
            Last statistics update {shortDate(data?.totals.last_updated ?? null)} · GitHub release
            counts synced {shortDate(data?.totals.github_synced_at ?? null)}
          </p>
        </div>
        <AdminActions />
      </div>

      {error && (
        <p className="mt-6 rounded-2xl border border-rose-300/25 bg-rose-300/[0.07] px-5 py-3 text-xs text-rose-100">
          {error}
        </p>
      )}

      {data?.totals.github_error && (
        <p className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] px-5 py-3 text-xs text-amber-100/90">
          Last GitHub sync problem: {data.totals.github_error}
        </p>
      )}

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
        <Card label="Website downloads, last 7 days" value={number.format(week)} icon={<Activity className="h-3.5 w-3.5" />} />
        <Card label="Website downloads, last 30 days" value={number.format(month)} icon={<Activity className="h-3.5 w-3.5" />} />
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
        <Rows rows={data?.versions ?? []} />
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
