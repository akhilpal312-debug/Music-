"use client";

import { useCallback, useEffect, useState } from "react";
import { Compass, Loader2, Play, RefreshCw, TriangleAlert } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { TrackList } from "@/components/TrackRow";
import { usePlayer } from "@/components/PlayerProvider";
import { getChart, searchTracks, type ChartResult, type Track } from "@/lib/music";

const REGIONS = [
  { code: "in", label: "India" },
  { code: "us", label: "Worldwide" },
] as const;

const MOODS = [
  { label: "Bollywood", query: "bollywood hits" },
  { label: "Punjabi", query: "punjabi hits" },
  { label: "Romance", query: "romantic love songs" },
  { label: "Chill", query: "lofi chill" },
  { label: "Workout", query: "workout motivation songs" },
  { label: "Devotional", query: "devotional bhajan" },
  { label: "Indie", query: "indie music" },
  { label: "Pop", query: "pop hits" },
] as const;

type Status = "loading" | "ready" | "error";

export function DiscoverClient() {
  const player = usePlayer();
  const [region, setRegion] = useState<"in" | "us">("in");
  const [mood, setMood] = useState<{ label: string; query: string } | null>(null);
  const [chart, setChart] = useState<ChartResult | null>(null);
  const [moodTracks, setMoodTracks] = useState<Track[] | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setError(null);

    if (mood) {
      searchTracks(mood.query, { limit: 30, signal: controller.signal })
        .then((tracks) => {
          setMoodTracks(tracks);
          setStatus("ready");
        })
        .catch((failure: unknown) => {
          if (failure instanceof Error && failure.name === "AbortError") return;
          setError(failure instanceof Error ? failure.message : "Search could not be completed.");
          setStatus("error");
        });
    } else {
      getChart(region, 25, controller.signal)
        .then((result) => {
          setChart(result);
          setStatus("ready");
        })
        .catch((failure: unknown) => {
          if (failure instanceof Error && failure.name === "AbortError") return;
          setError(failure instanceof Error ? failure.message : "Live music picks could not be loaded.");
          setStatus("error");
        });
    }

    return () => controller.abort();
  }, [region, mood, attempt]);

  const tracks = mood ? moodTracks ?? [] : chart?.tracks ?? [];
  const updatedLabel = chart?.updated
    ? new Date(chart.updated).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <main id="main-content" className="relative overflow-hidden pb-20 pt-28 sm:pt-32">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(233,203,163,0.13),transparent_65%)] blur-3xl"
      />
      <div className="container-x relative">
        <Reveal>
          <span className="eyebrow">
            <Compass className="h-3.5 w-3.5" />
            Music discovery
          </span>
          <h1 className="section-title mt-5 max-w-3xl">
            Find your next <span className="gradient-text">favourite song</span>
          </h1>
          <p className="section-sub max-w-2xl">
            Live picks and real catalogue results. Every song below can be previewed here in your
            browser with its official clip. Nothing on this page is a made-up playlist.
          </p>
        </Reveal>

        <Reveal delay={0.08} className="mt-8">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-white/[0.1] bg-white/[0.04] p-1">
              {REGIONS.map((item) => {
                const active = !mood && region === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      setMood(null);
                      setRegion(item.code);
                    }}
                    aria-pressed={active}
                    className={`rounded-full px-4 py-2 text-xs transition ${
                      active
                        ? "bg-champagne/15 text-champagne shadow-[0_0_20px_-8px_rgba(233,203,163,0.5)]"
                        : "text-silver hover:text-pearl"
                    }`}
                  >
                    Popular · {item.label}
                  </button>
                );
              })}
            </div>
            {mood ? (
              <button
                type="button"
                onClick={() => setMood(null)}
                className="rounded-full border border-champagne/30 bg-champagne/10 px-4 py-2 text-xs text-champagne transition hover:bg-champagne/15"
              >
                Mood: {mood.label} · clear
              </button>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[10px] uppercase tracking-[0.18em] text-silver/55">
              Browse a mood
            </span>
            {MOODS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setMood(item)}
                aria-pressed={mood?.label === item.label}
                className={`rounded-full border px-3.5 py-1.5 text-xs transition ${
                  mood?.label === item.label
                    ? "border-champagne/35 bg-champagne/15 text-champagne"
                    : "border-white/[0.09] bg-white/[0.03] text-silver hover:border-white/20 hover:text-pearl"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </Reveal>

        <section className="mt-10" aria-label="Discovery results">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl tracking-tight text-pearl sm:text-3xl">
                {mood ? `${mood.label} picks` : chart?.title ?? (region === "in" ? "Popular in India" : "Popular worldwide")}
              </h2>
              <p className="mt-1 text-xs text-silver/65">
                {mood
                  ? `Live Apple Music catalogue search results for “${mood.query}”. Order follows the search results, not a hand-made list.`
                  : `${chart?.source ?? "Apple Music catalogue"}${updatedLabel ? ` · feed updated ${updatedLabel}` : ""}. Playback uses official ~30 second preview clips.`}
              </p>
            </div>
            {status === "ready" && tracks.length > 0 ? (
              <button
                type="button"
                onClick={() => player.playQueue(tracks, 0)}
                className="btn-primary px-5 py-2.5 text-xs"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Play all
              </button>
            ) : null}
          </div>

          <div className="mt-5 rounded-[1.75rem] border border-white/[0.08] bg-white/[0.025] p-2 backdrop-blur-xl sm:p-3">
            {status === "loading" ? (
              <div className="space-y-2 p-2" aria-busy="true" aria-label="Loading music">
                {Array.from({ length: 7 }).map((_, row) => (
                  <div key={row} className="flex animate-pulse items-center gap-3 p-2">
                    <div className="h-11 w-11 rounded-xl bg-white/[0.07]" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-1/2 rounded-full bg-white/[0.07]" />
                      <div className="h-2.5 w-1/4 rounded-full bg-white/[0.05]" />
                    </div>
                  </div>
                ))}
                <p className="flex items-center gap-2 px-2 py-1 text-[11px] text-silver/55">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {mood ? "Searching the live catalogue…" : "Loading live music picks…"}
                </p>
              </div>
            ) : status === "error" ? (
              <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
                <TriangleAlert className="h-5 w-5 text-amber-200/80" />
                <p className="text-sm text-pearl">Music could not be loaded right now.</p>
                <p className="max-w-sm text-xs leading-relaxed text-silver/70">
                  {error ?? "The music service did not answer."}
                </p>
                <button type="button" onClick={retry} className="btn-ghost px-4 py-2 text-xs">
                  <RefreshCw className="h-3.5 w-3.5" /> Try again
                </button>
              </div>
            ) : tracks.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-silver/75">
                No songs were found for this mood. Try another one.
              </p>
            ) : (
              <TrackList tracks={tracks} showRank />
            )}
          </div>

          <p className="mt-4 text-[11px] leading-relaxed text-silver/55">
            Music data and preview clips come from Apple&apos;s public iTunes catalogue. Comfort
            Music is not affiliated with Apple. Full-length streaming is available in the Comfort
            Android app.
          </p>
        </section>
      </div>
    </main>
  );
}
