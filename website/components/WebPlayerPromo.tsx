"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Headphones, Loader2, Play, RefreshCw, TriangleAlert } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { TrackList } from "@/components/TrackRow";
import { usePlayer } from "@/components/PlayerProvider";
import { getChart, type Track } from "@/lib/music";

/**
 * A real, playable taste of the web player on the home page. The songs come
 * from Apple Music's live chart when available, otherwise catalogue search;
 * nothing is hard-coded.
 */
export function WebPlayerPromo() {
  const player = usePlayer();
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setTracks(null);
    setError(null);

    getChart("in", 6, controller.signal)
      .then((result) => setTracks(result.tracks.slice(0, 6)))
      .catch((failure: unknown) => {
        if (failure instanceof Error && failure.name === "AbortError") return;
        setError(failure instanceof Error ? failure.message : "Live music picks could not be loaded.");
      });

    return () => controller.abort();
  }, [attempt]);

  const loading = tracks === null && !error;

  return (
    <section id="listen" className="relative py-16 lg:py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1/4 h-[420px] bg-[radial-gradient(ellipse_at_center,rgba(124,92,230,0.12),transparent_70%)] blur-2xl"
      />
      <div className="container-x relative">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-white/[0.07] via-white/[0.03] to-transparent p-6 sm:p-9 lg:p-11">
            <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12">
              <div>
                <span className="eyebrow">
                  <Headphones className="h-3.5 w-3.5" />
                  Web player
                </span>
                <h2 className="section-title mt-5">
                  Try Comfort <span className="gradient-text">right now</span>
                </h2>
                <p className="section-sub">
                  The browser player carries the same quiet, glassy look as the app. Press play on a
                  real Apple Music preview clip. No account, no install, no sample data.
                </p>

                <div className="mt-7 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (tracks?.length) player.playQueue(tracks, 0);
                    }}
                    disabled={!tracks?.length}
                    className="btn-primary px-5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Play popular picks
                  </button>
                  <Link href="/discover" className="btn-ghost px-5 py-2.5 text-xs">
                    Discover more
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <p className="mt-5 text-[11px] leading-relaxed text-silver/60">
                  Browser playback uses official ~30 second preview clips. Full songs, offline
                  downloads and background play live in the Comfort Android app.
                </p>
              </div>

              <div className="rounded-[1.6rem] border border-white/[0.08] bg-ink-950/45 p-3 sm:p-4">
                <div className="flex items-center justify-between gap-3 px-2 pb-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-champagne/80">
                      Live picks
                    </p>
                    <h3 className="mt-0.5 text-sm font-medium text-pearl">Popular right now</h3>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-silver/65">
                    Apple Music catalogue
                  </span>
                </div>

                {loading ? (
                  <div className="space-y-2 py-2" aria-busy="true" aria-label="Loading live picks">
                    {[0, 1, 2, 3].map((row) => (
                      <div key={row} className="flex animate-pulse items-center gap-3 px-2 py-2">
                        <div className="h-11 w-11 rounded-xl bg-white/[0.07]" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 w-2/3 rounded-full bg-white/[0.07]" />
                          <div className="h-2.5 w-1/3 rounded-full bg-white/[0.05]" />
                        </div>
                      </div>
                    ))}
                    <p className="flex items-center gap-2 px-2 pt-1 text-[11px] text-silver/55">
                      <Loader2 className="h-3 w-3 animate-spin" /> Loading real songs from the
                      catalogue…
                    </p>
                  </div>
                ) : error ? (
                  <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
                    <TriangleAlert className="h-5 w-5 text-amber-200/80" />
                    <p className="text-sm text-pearl">Live picks are not available right now.</p>
                    <p className="max-w-xs text-xs leading-relaxed text-silver/70">{error}</p>
                    <button type="button" onClick={retry} className="btn-ghost px-4 py-2 text-xs">
                      <RefreshCw className="h-3.5 w-3.5" /> Try again
                    </button>
                  </div>
                ) : tracks && tracks.length > 0 ? (
                  <TrackList tracks={tracks} showRank />
                ) : (
                  <p className="px-3 py-8 text-center text-xs text-silver/70">
                    No songs were returned. Please try again later.
                  </p>
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
