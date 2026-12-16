"use client";

import Link from "next/link";
import { Heart, Play, Shuffle } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { TrackList } from "@/components/TrackRow";
import { usePlayer } from "@/components/PlayerProvider";

export function FavoritesClient() {
  const player = usePlayer();
  const favorites = player.favorites;

  function shufflePlay() {
    if (!favorites.length) return;
    const copy = [...favorites];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (!player.shuffle) player.toggleShuffle();
    player.playQueue(copy, 0);
  }

  return (
    <main id="main-content" className="relative overflow-hidden pb-20 pt-28 sm:pt-32">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-[480px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(223,168,146,0.14),transparent_65%)] blur-3xl"
      />
      <div className="container-x relative max-w-5xl">
        <Reveal>
          <span className="eyebrow">
            <Heart className="h-3.5 w-3.5" />
            Favorites
          </span>
          <h1 className="section-title mt-5 max-w-3xl">
            Songs you <span className="gradient-text">love</span>
          </h1>
          <p className="section-sub max-w-2xl">
            Tap the heart on any song to keep it here. Favorites stay in this browser, so no account
            is needed.
          </p>
        </Reveal>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-silver/65">
            {player.hydrated
              ? `${favorites.length} ${favorites.length === 1 ? "favorite song" : "favorite songs"}`
              : "Loading favorites…"}
          </p>
          {favorites.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => player.playQueue(favorites, 0)}
                className="btn-primary px-5 py-2.5 text-xs"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> Play all
              </button>
              <button type="button" onClick={shufflePlay} className="btn-ghost px-5 py-2.5 text-xs">
                <Shuffle className="h-3.5 w-3.5" /> Shuffle play
              </button>
            </div>
          ) : null}
        </div>

        <section className="mt-4 rounded-[1.75rem] border border-white/[0.08] bg-white/[0.025] p-3 backdrop-blur-xl sm:p-4">
          {!player.hydrated ? (
            <div className="space-y-2" aria-busy="true">
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex animate-pulse items-center gap-3 p-3">
                  <div className="h-11 w-11 rounded-xl bg-white/[0.07]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/2 rounded-full bg-white/[0.07]" />
                    <div className="h-2.5 w-1/4 rounded-full bg-white/[0.05]" />
                  </div>
                </div>
              ))}
            </div>
          ) : favorites.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-rose/25 bg-rose/10 text-rose">
                <Heart className="h-6 w-6" />
              </span>
              <p className="mt-4 text-sm text-pearl">No favorites yet.</p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-silver/70">
                Open Discover or search for a song. Tap the heart beside it, and it will be waiting
                here next time you visit in this browser.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Link href="/discover" className="btn-primary px-5 py-2.5 text-xs">
                  Discover music
                </Link>
                <Link href="/search" className="btn-ghost px-5 py-2.5 text-xs">
                  Search songs
                </Link>
              </div>
            </div>
          ) : (
            <TrackList
              tracks={favorites}
              onRemove={(track) => player.toggleFavorite(track)}
              removeLabel="Remove from favorites"
            />
          )}
        </section>

        <p className="mt-5 text-[11px] leading-relaxed text-silver/55">
          Favorites are stored only in this browser&apos;s local storage. Clearing browser data
          removes them. Playback uses official ~30 second preview clips.
        </p>
      </div>
    </main>
  );
}
