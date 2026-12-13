"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, Download, Github, Smartphone, TriangleAlert } from "lucide-react";
import { Reveal } from "@/components/Reveal";

type Stats = {
  ok: boolean;
  totalDownloads: number | null;
  websiteDownloads: number | null;
  githubDownloads: number | null;
  firstLaunches: number | null;
  lastUpdated: string | null;
  githubSyncedAt: string | null;
  githubStale?: boolean;
  warnings?: string[];
  error?: string;
};

const number = new Intl.NumberFormat("en-US");

/** Counts up to a value, and keeps a smooth transition when the value changes. */
function useCountUp(value: number | null) {
  const [display, setDisplay] = useState(0);
  const shown = useRef(0);

  useEffect(() => {
    if (value === null) return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      shown.current = value;
      setDisplay(value);
      return;
    }

    const origin = shown.current;
    const delta = value - origin;
    if (delta === 0) return;
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 1200);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(origin + delta * eased);
      shown.current = current;
      setDisplay(current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return display;
}

function relativeTime(iso: string | null, now: number) {
  if (!iso) return "not yet";
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "unknown";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function Metric({
  icon,
  label,
  value,
  hint,
  highlight = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | null;
  hint: string;
  highlight?: boolean;
}) {
  const counted = useCountUp(value);

  return (
    <div
      className={`relative overflow-hidden rounded-[1.75rem] border p-6 transition ${
        highlight
          ? "border-champagne/25 bg-gradient-to-br from-champagne/[0.13] via-white/[0.05] to-transparent"
          : "border-white/[0.08] bg-white/[0.03]"
      } backdrop-blur-xl`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[radial-gradient(circle,rgba(233,203,163,0.22),transparent_65%)] blur-2xl"
      />
      <div className="relative flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-silver/75">
        <span className="text-champagne/80">{icon}</span>
        {label}
      </div>
      <div className="relative mt-4 flex items-baseline gap-2">
        <span
          className={`font-display tabular-nums tracking-tight text-pearl ${
            highlight ? "text-[2.75rem] sm:text-[3.5rem]" : "text-[1.85rem] sm:text-[2.25rem]"
          }`}
          aria-live="polite"
        >
          {value === null ? "—" : number.format(counted)}
        </span>
      </div>
      <p className="relative mt-2 text-[11px] leading-relaxed text-silver/80">{hint}</p>
    </div>
  );
}

export function DownloadStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        const res = await fetch("/api/stats", { cache: "no-store" });
        const json = (await res.json()) as Stats;
        if (!alive) return;
        setStats(json);
        setFailed(!json.ok);
      } catch {
        if (alive) setFailed(true);
      }
    }

    load();
    const timer = window.setInterval(load, 60_000);

    let close: (() => void) | undefined;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (url && key) {
      import("@supabase/supabase-js")
        .then(({ createClient }) => {
          if (!alive) return;
          const supabase = createClient(url, key);
          const channel = supabase
            .channel("comfort-download-statistics")
            .on(
              "postgres_changes",
              { event: "UPDATE", schema: "public", table: "download_statistics" },
              (message) => {
                const row = message.new as Record<string, unknown>;
                setStats((previous) =>
                  previous
                    ? {
                        ...previous,
                        ok: true,
                        totalDownloads: Number(row.total_downloads ?? previous.totalDownloads),
                        websiteDownloads: Number(row.website_downloads ?? previous.websiteDownloads),
                        githubDownloads: Number(row.github_downloads ?? previous.githubDownloads),
                        firstLaunches: Number(row.first_launches ?? previous.firstLaunches),
                        lastUpdated: (row.last_updated as string) ?? previous.lastUpdated,
                        githubSyncedAt: (row.github_synced_at as string) ?? previous.githubSyncedAt,
                      }
                    : previous,
                );
              },
            )
            .subscribe();
          close = () => {
            void supabase.removeChannel(channel);
          };
        })
        .catch(() => undefined);
    }

    const ticker = window.setInterval(() => setNow(Date.now()), 30_000);

    return () => {
      alive = false;
      window.clearInterval(timer);
      window.clearInterval(ticker);
      close?.();
    };
  }, []);

  const warnings = stats?.warnings ?? [];
  const unavailable = failed || stats?.ok === false;
  const loaded = stats?.ok === true;

  return (
    <section id="downloads" className="relative py-20 lg:py-28">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-10 h-[420px] bg-[radial-gradient(ellipse_at_center,rgba(233,203,163,0.08),transparent_70%)] blur-2xl"
      />
      <div className="container-x relative">
        <Reveal className="max-w-2xl">
          <span className="eyebrow">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-champagne/70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-champagne" />
            </span>
            Live downloads
          </span>
          <h2 className="section-title mt-5">
            Comfort in <span className="gradient-text">numbers</span>
          </h2>
          <p className="section-sub">
            Counted from real downloads of the app and the official GitHub release assets. Nothing
            here is estimated.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            icon={<Download className="h-3.5 w-3.5" />}
            label="Total downloads"
            value={loaded ? stats!.totalDownloads : null}
            hint="Website downloads plus GitHub release downloads."
            highlight
          />
          <Metric
            icon={<Activity className="h-3.5 w-3.5" />}
            label="Website downloads"
            value={loaded ? stats!.websiteDownloads : null}
            hint="Downloads started from this website."
          />
          <Metric
            icon={<Github className="h-3.5 w-3.5" />}
            label="GitHub downloads"
            value={loaded ? stats!.githubDownloads : null}
            hint="APK and AAB assets counted by the GitHub releases API."
          />
          <Metric
            icon={<Smartphone className="h-3.5 w-3.5" />}
            label="First app launches"
            value={loaded ? stats!.firstLaunches : null}
            hint="Installations that opened the app once. This is not a count of people."
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-ink-950/40 px-5 py-4">
          <div className="flex items-center gap-2 text-[11px] text-silver/85">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span>
              {unavailable
                ? "Live statistics are unavailable right now."
                : `Updated ${relativeTime(stats?.lastUpdated ?? null, now)}`}
            </span>
            <span className="text-silver/35">·</span>
            <span>
              GitHub release counts synced {relativeTime(stats?.githubSyncedAt ?? null, now)}
            </span>
          </div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-silver/55">
            Downloads are not installations
          </p>
        </div>

        {(warnings.length > 0 || unavailable) && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] px-5 py-3 text-[11px] leading-relaxed text-amber-100/90">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {unavailable
                ? stats?.error ?? "The statistics service could not be reached. Please try again later."
                : warnings.join(" ")}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
