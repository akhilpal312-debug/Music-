"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ListMusic,
  Loader2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { TrackList } from "@/components/TrackRow";
import { usePlayer } from "@/components/PlayerProvider";
import {
  getChart,
  MIXES,
  searchTracks,
  type MixDef,
  type Track,
} from "@/lib/music";

type MixStatus = "idle" | "loading" | "ready" | "error";

export function PlaylistsClient() {
  const player = usePlayer();
  const [newName, setNewName] = useState("");
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [selectedMix, setSelectedMix] = useState<MixDef | null>(null);
  const [mixTracks, setMixTracks] = useState<Track[]>([]);
  const [mixStatus, setMixStatus] = useState<MixStatus>("idle");
  const [mixError, setMixError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const selectedPlaylist = player.playlists.find((playlist) => playlist.id === selectedPlaylistId) ?? null;

  useEffect(() => {
    if (!selectedPlaylistId) return;
    if (!player.playlists.some((playlist) => playlist.id === selectedPlaylistId)) {
      setSelectedPlaylistId(null);
    }
  }, [player.playlists, selectedPlaylistId]);

  useEffect(() => {
    if (!selectedMix) {
      setMixStatus("idle");
      setMixTracks([]);
      setMixError(null);
      return;
    }

    const controller = new AbortController();
    setMixStatus("loading");
    setMixError(null);
    setMixTracks([]);

    const request = selectedMix.kind === "chart"
      ? getChart(selectedMix.country ?? "in", 30, controller.signal).then((result) => result.tracks)
      : searchTracks(selectedMix.query ?? selectedMix.title, {
          limit: 30,
          signal: controller.signal,
        });

    request
      .then((tracks) => {
        setMixTracks(tracks);
        setMixStatus("ready");
      })
      .catch((failure: unknown) => {
        if (failure instanceof Error && failure.name === "AbortError") return;
        setMixError(failure instanceof Error ? failure.message : "This mix could not be loaded.");
        setMixStatus("error");
      });

    return () => controller.abort();
  }, [selectedMix, attempt]);

  const retryMix = useCallback(() => setAttempt((count) => count + 1), []);

  function create(event: FormEvent) {
    event.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    const id = player.createPlaylist(clean);
    setNewName("");
    setSelectedMix(null);
    setSelectedPlaylistId(id);
  }

  function openPlaylist(id: string) {
    setSelectedMix(null);
    setSelectedPlaylistId(id);
  }

  function openMix(mix: MixDef) {
    setSelectedPlaylistId(null);
    setSelectedMix(mix);
  }

  function renameSelected() {
    if (!selectedPlaylist) return;
    const name = window.prompt("Rename playlist", selectedPlaylist.name);
    if (name?.trim()) player.renamePlaylist(selectedPlaylist.id, name);
  }

  function deleteSelected() {
    if (!selectedPlaylist) return;
    if (window.confirm(`Delete “${selectedPlaylist.name}”? This cannot be undone.`)) {
      player.deletePlaylist(selectedPlaylist.id);
      setSelectedPlaylistId(null);
    }
  }

  return (
    <main id="main-content" className="relative overflow-hidden pb-20 pt-28 sm:pt-32">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(233,203,163,0.12),transparent_65%)] blur-3xl"
      />
      <div className="container-x relative">
        <Reveal>
          <span className="eyebrow">
            <ListMusic className="h-3.5 w-3.5" />
            Playlists
          </span>
          <h1 className="section-title mt-5 max-w-3xl">
            Your music, <span className="gradient-text">your way</span>
          </h1>
          <p className="section-sub max-w-2xl">
            Build playlists that stay in this browser, or start from a live mix built from real
            charts and catalogue results. No account is needed on the website.
          </p>
        </Reveal>

        <section className="mt-12" aria-labelledby="your-playlists">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="your-playlists" className="font-display text-2xl tracking-tight text-pearl sm:text-3xl">
                Your playlists
              </h2>
              <p className="mt-1 text-xs text-silver/65">
                Saved only in this browser. Add songs from any track menu or the full player.
              </p>
            </div>
            <form onSubmit={create} className="flex w-full max-w-sm items-center gap-2">
              <label htmlFor="new-playlist" className="sr-only">
                New playlist name
              </label>
              <input
                id="new-playlist"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="New playlist name"
                maxLength={60}
                className="min-w-0 flex-1 rounded-full border border-white/[0.1] bg-white/[0.045] px-4 py-2.5 text-xs text-pearl outline-none transition placeholder:text-silver/45 focus:border-champagne/45"
              />
              <button type="submit" disabled={!newName.trim()} className="btn-primary px-4 py-2.5 text-xs disabled:opacity-45">
                <Plus className="h-3.5 w-3.5" /> Create
              </button>
            </form>
          </div>

          {!player.hydrated ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-28 animate-pulse rounded-[1.5rem] border border-white/[0.06] bg-white/[0.025]" />
              ))}
            </div>
          ) : player.playlists.length === 0 ? (
            <div className="mt-5 rounded-[1.75rem] border border-dashed border-white/[0.12] bg-white/[0.02] p-8 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-champagne">
                <ListMusic className="h-5 w-5" />
              </span>
              <p className="mt-4 text-sm text-pearl">No playlists yet.</p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-silver/70">
                Type a name above to create one. Then open Discover or Search and use the three-dot
                menu on any song to add it.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {player.playlists.map((playlist) => {
                const active = selectedPlaylistId === playlist.id;
                const cover = playlist.tracks.find((track) => track.artwork)?.artwork;
                return (
                  <button
                    key={playlist.id}
                    type="button"
                    onClick={() => openPlaylist(playlist.id)}
                    aria-pressed={active}
                    className={`flex items-center gap-4 rounded-[1.5rem] border p-4 text-left backdrop-blur-xl transition duration-300 hover:-translate-y-0.5 ${
                      active
                        ? "border-champagne/35 bg-champagne/[0.08]"
                        : "border-white/[0.08] bg-white/[0.03] hover:border-white/20"
                    }`}
                  >
                    <span className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-[1.1rem] border border-white/10 bg-gradient-to-br from-champagne/20 to-rose/10 text-champagne">
                      {cover ? (
                        <img src={cover} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <ListMusic className="h-6 w-6" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-pearl">{playlist.name}</span>
                      <span className="mt-0.5 block text-xs text-silver/65">
                        {playlist.tracks.length} {playlist.tracks.length === 1 ? "song" : "songs"}
                      </span>
                      <span className="mt-1.5 block text-[10px] uppercase tracking-[0.14em] text-silver/45">
                        This browser
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {selectedPlaylist ? (
            <div className="mt-6 rounded-[1.75rem] border border-champagne/20 bg-white/[0.035] p-4 backdrop-blur-xl sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-champagne/75">Playlist</p>
                  <h3 className="truncate font-display text-2xl text-pearl sm:text-3xl">
                    {selectedPlaylist.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-silver/65">
                    {selectedPlaylist.tracks.length} {selectedPlaylist.tracks.length === 1 ? "song" : "songs"} · stored in this browser
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={selectedPlaylist.tracks.length === 0}
                    onClick={() => player.playQueue(selectedPlaylist.tracks, 0)}
                    className="btn-primary px-4 py-2 text-xs disabled:opacity-45"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Play all
                  </button>
                  <button type="button" onClick={renameSelected} className="btn-ghost px-4 py-2 text-xs">
                    <Pencil className="h-3.5 w-3.5" /> Rename
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    className="inline-flex items-center gap-2 rounded-full border border-rose-300/20 bg-rose-300/[0.05] px-4 py-2 text-xs text-rose-100/90 transition hover:bg-rose-300/[0.1]"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>

              <div className="mt-4">
                {selectedPlaylist.tracks.length ? (
                  <TrackList
                    tracks={selectedPlaylist.tracks}
                    onRemove={(track) => player.removeFromPlaylist(selectedPlaylist.id, track.id)}
                    removeLabel="Remove from playlist"
                  />
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/[0.12] px-4 py-8 text-center">
                    <p className="text-sm text-pearl">This playlist is empty.</p>
                    <p className="mt-1 text-xs text-silver/65">
                      Find a song and choose “Add to playlist” from its menu.
                    </p>
                    <Link href="/discover" className="btn-ghost mt-4 px-4 py-2 text-xs">
                      Discover songs
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </section>

        <section className="mt-14" aria-labelledby="comfort-mixes">
          <div>
            <h2 id="comfort-mixes" className="font-display text-2xl tracking-tight text-pearl sm:text-3xl">
              Live mixes
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-silver/65">
              Not fixed playlists: each mix is built when you open it, from Apple Music's chart
              when available or a live catalogue search. Playback uses official preview clips.
            </p>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MIXES.map((mix) => {
              const active = selectedMix?.id === mix.id;
              return (
                <button
                  key={mix.id}
                  type="button"
                  onClick={() => openMix(mix)}
                  aria-pressed={active}
                  className={`group relative overflow-hidden rounded-[1.5rem] border p-5 text-left backdrop-blur-xl transition duration-300 hover:-translate-y-1 ${
                    active
                      ? "border-champagne/35 bg-champagne/[0.08]"
                      : "border-white/[0.08] bg-white/[0.03] hover:border-white/20"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${mix.accent} opacity-70 transition group-hover:opacity-100`}
                  />
                  <span className="relative flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-champagne/80">
                    <Sparkles className="h-3 w-3" />
                    {mix.kind === "chart" ? "Live picks" : "Catalogue search"}
                  </span>
                  <span className="relative mt-3 block font-display text-2xl leading-tight text-pearl">
                    {mix.title}
                  </span>
                  <span className="relative mt-2 block text-xs leading-relaxed text-silver/75">
                    {mix.subtitle}
                  </span>
                  <span className="relative mt-4 inline-flex items-center gap-1.5 text-[11px] text-champagne">
                    Open mix <Play className="h-3 w-3 fill-current" />
                  </span>
                </button>
              );
            })}
          </div>

          {selectedMix ? (
            <div className="mt-6 rounded-[1.75rem] border border-champagne/20 bg-white/[0.035] p-4 backdrop-blur-xl sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-champagne/75">
                    Live mix
                  </p>
                  <h3 className="font-display text-2xl text-pearl sm:text-3xl">{selectedMix.title}</h3>
                  <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-silver/65">
                    {selectedMix.subtitle}
                  </p>
                </div>
                {mixStatus === "ready" && mixTracks.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => player.playQueue(mixTracks, 0)}
                    className="btn-primary px-4 py-2 text-xs"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Play all
                  </button>
                ) : null}
              </div>

              <div className="mt-4">
                {mixStatus === "loading" || mixStatus === "idle" ? (
                  <div className="space-y-2 p-2" aria-busy="true" aria-label="Loading mix">
                    {Array.from({ length: 5 }).map((_, row) => (
                      <div key={row} className="flex animate-pulse items-center gap-3 p-2">
                        <div className="h-11 w-11 rounded-xl bg-white/[0.07]" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 w-1/2 rounded-full bg-white/[0.07]" />
                          <div className="h-2.5 w-1/4 rounded-full bg-white/[0.05]" />
                        </div>
                      </div>
                    ))}
                    <p className="flex items-center gap-2 px-2 py-1 text-[11px] text-silver/55">
                      <Loader2 className="h-3 w-3 animate-spin" /> Building this mix from live music
                      data…
                    </p>
                  </div>
                ) : mixStatus === "error" ? (
                  <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
                    <TriangleAlert className="h-5 w-5 text-amber-200/80" />
                    <p className="text-sm text-pearl">This mix could not be loaded.</p>
                    <p className="max-w-sm text-xs leading-relaxed text-silver/70">
                      {mixError ?? "The music service did not answer."}
                    </p>
                    <button type="button" onClick={retryMix} className="btn-ghost px-4 py-2 text-xs">
                      <RefreshCw className="h-3.5 w-3.5" /> Try again
                    </button>
                  </div>
                ) : mixTracks.length ? (
                  <TrackList tracks={mixTracks} showRank />
                ) : (
                  <p className="px-2 py-8 text-center text-sm text-silver/70">
                    No songs were found for this mix right now.
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </section>

        <p className="mt-8 text-[11px] leading-relaxed text-silver/55">
          Website playlists and favorites are stored in this browser using local storage. They are
          not uploaded to a server, and clearing browser data removes them. In the Comfort Android
          app, your library and playlists live in your own account and device.
        </p>
      </div>
    </main>
  );
}
