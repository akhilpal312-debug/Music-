"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Album as AlbumIcon,
  ArrowLeft,
  Disc3,
  Loader2,
  Music2,
  Play,
  RefreshCw,
  Search,
  TriangleAlert,
  UserRound,
  X,
} from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { TrackList } from "@/components/TrackRow";
import { usePlayer } from "@/components/PlayerProvider";
import {
  lookupAlbumTracks,
  lookupArtistTracks,
  searchAlbums,
  searchArtists,
  searchTracks,
  type AlbumResult,
  type ArtistResult,
  type Track,
} from "@/lib/music";

type Tab = "songs" | "albums" | "artists";
type Status = "idle" | "loading" | "ready" | "error";

const TABS: { id: Tab; label: string; icon: typeof Music2 }[] = [
  { id: "songs", label: "Songs", icon: Music2 },
  { id: "albums", label: "Albums", icon: Disc3 },
  { id: "artists", label: "Artists", icon: UserRound },
];

const SUGGESTIONS = ["Arijit Singh", "Diljit Dosanjh", "Taylor Swift", "A. R. Rahman", "Coldplay", "Lofi"];

export function SearchClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const player = usePlayer();

  const initialQuery = (searchParams.get("q") ?? "").slice(0, 80);
  const [input, setInput] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [tab, setTab] = useState<Tab>("songs");
  const [status, setStatus] = useState<Status>(initialQuery.trim() ? "loading" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [songs, setSongs] = useState<Track[]>([]);
  const [albums, setAlbums] = useState<AlbumResult[]>([]);
  const [artists, setArtists] = useState<ArtistResult[]>([]);
  const [attempt, setAttempt] = useState(0);

  const [selectedAlbum, setSelectedAlbum] = useState<AlbumResult | null>(null);
  const [albumTracks, setAlbumTracks] = useState<Track[] | null>(null);
  const [albumStatus, setAlbumStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [albumError, setAlbumError] = useState<string | null>(null);

  const [selectedArtist, setSelectedArtist] = useState<ArtistResult | null>(null);
  const [artistTracks, setArtistTracks] = useState<Track[] | null>(null);
  const [artistStatus, setArtistStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [artistError, setArtistError] = useState<string | null>(null);

  const detailToken = useRef(0);
  const lastPushed = useRef(initialQuery.trim());

  // Debounce typing into a search query. Two characters is the minimum.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = input.trim().slice(0, 80);
      setQuery(next.length >= 2 ? next : "");
    }, 450);
    return () => window.clearTimeout(timer);
  }, [input]);

  // Keep ?q= in the address bar so a search can be shared or reloaded.
  useEffect(() => {
    if (query === lastPushed.current) return;
    lastPushed.current = query;
    const target = query ? `/search?q=${encodeURIComponent(query)}` : "/search";
    router.replace(target, { scroll: false });
  }, [query, router]);

  useEffect(() => {
    if (!query) {
      setStatus("idle");
      setError(null);
      setSongs([]);
      setAlbums([]);
      setArtists([]);
      return;
    }

    const controller = new AbortController();
    setStatus("loading");
    setError(null);
    setSelectedAlbum(null);
    setSelectedArtist(null);
    detailToken.current += 1;
    setAlbumStatus("idle");
    setArtistStatus("idle");

    const run =
      tab === "songs"
        ? searchTracks(query, { limit: 30, signal: controller.signal }).then((result) => {
            setSongs(result);
            return result.length;
          })
        : tab === "albums"
          ? searchAlbums(query, { limit: 24, signal: controller.signal }).then((result) => {
              setAlbums(result);
              return result.length;
            })
          : searchArtists(query, { limit: 24, signal: controller.signal }).then((result) => {
              setArtists(result);
              return result.length;
            });

    run
      .then(() => setStatus("ready"))
      .catch((failure: unknown) => {
        if (failure instanceof Error && failure.name === "AbortError") return;
        setError(failure instanceof Error ? failure.message : "Search could not be completed.");
        setStatus("error");
      });

    return () => controller.abort();
  }, [query, tab, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  function submit(event: FormEvent) {
    event.preventDefault();
    const clean = input.trim().slice(0, 80);
    setInput(clean);
    if (clean.length >= 2) {
      setQuery(clean);
      lastPushed.current = "";
    }
  }

  function useSuggestion(value: string) {
    setInput(value);
    setQuery(value);
    lastPushed.current = "";
  }

  function clear() {
    setInput("");
    setQuery("");
    lastPushed.current = "";
    setStatus("idle");
  }

  async function openAlbum(album: AlbumResult) {
    const token = ++detailToken.current;
    setSelectedAlbum(album);
    setAlbumTracks(null);
    setAlbumError(null);
    setAlbumStatus("loading");
    try {
      const tracks = await lookupAlbumTracks(album.id, { limit: 50 });
      if (token !== detailToken.current) return;
      setAlbumTracks(tracks);
      setAlbumStatus("ready");
    } catch (failure) {
      if (token !== detailToken.current) return;
      setAlbumError(failure instanceof Error ? failure.message : "The album could not be loaded.");
      setAlbumStatus("error");
    }
  }

  async function openArtist(artist: ArtistResult) {
    const token = ++detailToken.current;
    setSelectedArtist(artist);
    setArtistTracks(null);
    setArtistError(null);
    setArtistStatus("loading");
    try {
      const tracks = await lookupArtistTracks(artist.id, { limit: 15 });
      if (token !== detailToken.current) return;
      setArtistTracks(tracks);
      setArtistStatus("ready");
    } catch (failure) {
      if (token !== detailToken.current) return;
      setArtistError(failure instanceof Error ? failure.message : "The artist could not be loaded.");
      setArtistStatus("error");
    }
  }

  const count = tab === "songs" ? songs.length : tab === "albums" ? albums.length : artists.length;

  return (
    <main id="main-content" className="relative overflow-hidden pb-20 pt-28 sm:pt-32">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-[480px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(223,168,146,0.11),transparent_65%)] blur-3xl"
      />
      <div className="container-x relative">
        <Reveal>
          <span className="eyebrow">
            <Search className="h-3.5 w-3.5" />
            Search
          </span>
          <h1 className="section-title mt-5 max-w-3xl">
            Search the <span className="gradient-text">music catalogue</span>
          </h1>
          <p className="section-sub max-w-2xl">
            Find songs, albums and artists through the live Apple Music catalogue. Play any result
            here with its official preview clip.
          </p>
        </Reveal>

        <Reveal delay={0.06} className="mt-8">
          <form onSubmit={submit} role="search" className="flex flex-col gap-3 sm:flex-row">
            <label htmlFor="music-search" className="sr-only">
              Search for songs, albums or artists
            </label>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-silver/55" />
              <input
                id="music-search"
                type="search"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Search songs, albums or artists…"
                autoComplete="off"
                enterKeyHint="search"
                maxLength={80}
                className="w-full rounded-full border border-white/[0.1] bg-white/[0.045] py-3.5 pl-11 pr-11 text-sm text-pearl outline-none backdrop-blur-xl transition placeholder:text-silver/45 focus:border-champagne/45 focus:bg-white/[0.06]"
              />
              {input ? (
                <button
                  type="button"
                  onClick={clear}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-silver/60 transition hover:bg-white/[0.06] hover:text-pearl"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>
            <button type="submit" className="btn-primary px-7 py-3.5">
              Search
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-silver/55">Try:</span>
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => useSuggestion(suggestion)}
                className="rounded-full border border-white/[0.09] bg-white/[0.03] px-3.5 py-1.5 text-xs text-silver transition hover:border-champagne/30 hover:text-pearl"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </Reveal>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full border border-white/[0.1] bg-white/[0.04] p-1" role="tablist" aria-label="Result type">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs transition ${
                    active
                      ? "bg-champagne/15 text-champagne shadow-[0_0_20px_-8px_rgba(233,203,163,0.5)]"
                      : "text-silver hover:text-pearl"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
          {status === "ready" && query ? (
            <p className="text-[11px] text-silver/55">
              {count} {count === 1 ? "result" : "results"} for “{query}”
            </p>
          ) : null}
        </div>

        <section className="mt-4" aria-live="polite" aria-busy={status === "loading"}>
          {status === "idle" ? (
            <div className="rounded-[1.75rem] border border-white/[0.08] bg-white/[0.025] p-10 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-champagne">
                <Music2 className="h-5 w-5" />
              </span>
              <p className="mt-4 text-sm text-pearl">Type at least two characters to start searching.</p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-silver/70">
                Results come straight from the Apple Music catalogue. Search is not limited to a
                fixed list of songs.
              </p>
            </div>
          ) : status === "loading" ? (
            <div className="rounded-[1.75rem] border border-white/[0.08] bg-white/[0.025] p-3" aria-label="Searching">
              {Array.from({ length: 5 }).map((_, row) => (
                <div key={row} className="flex animate-pulse items-center gap-3 p-3">
                  <div className="h-11 w-11 rounded-xl bg-white/[0.07]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/2 rounded-full bg-white/[0.07]" />
                    <div className="h-2.5 w-1/4 rounded-full bg-white/[0.05]" />
                  </div>
                </div>
              ))}
              <p className="flex items-center gap-2 px-3 py-2 text-[11px] text-silver/55">
                <Loader2 className="h-3 w-3 animate-spin" /> Searching for “{query}”…
              </p>
            </div>
          ) : status === "error" ? (
            <div className="flex flex-col items-center gap-3 rounded-[1.75rem] border border-amber-300/15 bg-amber-300/[0.04] px-4 py-12 text-center">
              <TriangleAlert className="h-5 w-5 text-amber-200/80" />
              <p className="text-sm text-pearl">Search could not be completed.</p>
              <p className="max-w-sm text-xs leading-relaxed text-silver/70">
                {error ?? "The music catalogue did not answer."}
              </p>
              <button type="button" onClick={retry} className="btn-ghost px-4 py-2 text-xs">
                <RefreshCw className="h-3.5 w-3.5" /> Try again
              </button>
            </div>
          ) : tab === "songs" ? (
            songs.length ? (
              <div className="rounded-[1.75rem] border border-white/[0.08] bg-white/[0.025] p-2 sm:p-3">
                <TrackList tracks={songs} />
              </div>
            ) : (
              <EmptyState query={query} label="songs" />
            )
          ) : tab === "albums" ? (
            albums.length ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {albums.map((album) => (
                    <button
                      key={album.id}
                      type="button"
                      onClick={() => openAlbum(album)}
                      aria-pressed={selectedAlbum?.id === album.id}
                      className={`group rounded-[1.5rem] border p-3 text-left backdrop-blur-xl transition duration-300 hover:-translate-y-1 ${
                        selectedAlbum?.id === album.id
                          ? "border-champagne/35 bg-champagne/[0.08]"
                          : "border-white/[0.08] bg-white/[0.03] hover:border-white/20"
                      }`}
                    >
                      <span className="relative block aspect-square overflow-hidden rounded-[1.1rem] border border-white/10 bg-ink-800">
                        {album.artwork ? (
                          <img
                            src={album.artwork}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <span className="grid h-full w-full place-items-center text-champagne">
                            <AlbumIcon className="h-7 w-7" />
                          </span>
                        )}
                        <span className="absolute bottom-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-black/45 text-pearl opacity-0 backdrop-blur transition group-hover:opacity-100">
                          <Play className="ml-0.5 h-4 w-4 fill-current" />
                        </span>
                      </span>
                      <span className="mt-3 block truncate text-sm font-medium text-pearl">
                        {album.title}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-silver/70">
                        {album.artist}
                      </span>
                      <span className="mt-2 block text-[11px] text-silver/50">
                        {[
                          album.trackCount > 0 ? `${album.trackCount} songs` : null,
                          album.releaseDate ? album.releaseDate.slice(0, 4) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </button>
                  ))}
                </div>

                {selectedAlbum ? (
                  <div className="mt-6 rounded-[1.75rem] border border-champagne/20 bg-white/[0.035] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {selectedAlbum.artwork ? (
                          <img
                            src={selectedAlbum.artwork}
                            alt=""
                            className="h-14 w-14 rounded-xl border border-white/10 object-cover"
                          />
                        ) : null}
                        <div className="min-w-0">
                          <p className="text-[10px] uppercase tracking-[0.18em] text-champagne/75">
                            Album
                          </p>
                          <h2 className="truncate font-display text-xl text-pearl">
                            {selectedAlbum.title}
                          </h2>
                          <p className="truncate text-xs text-silver/70">{selectedAlbum.artist}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {albumStatus === "ready" && albumTracks?.length ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (albumTracks?.length) player.playQueue(albumTracks, 0);
                            }}
                            className="btn-primary px-4 py-2 text-xs"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" /> Play album
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            detailToken.current += 1;
                            setSelectedAlbum(null);
                            setAlbumStatus("idle");
                          }}
                          aria-label="Close album details"
                          className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-silver transition hover:text-pearl"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4">
                      {albumStatus === "loading" ? (
                        <p className="flex items-center gap-2 px-2 py-6 text-xs text-silver/65">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading album tracks…
                        </p>
                      ) : albumStatus === "error" ? (
                        <div className="flex flex-wrap items-center gap-3 px-2 py-4 text-xs text-silver/75">
                          <span>{albumError ?? "Album tracks could not be loaded."}</span>
                          <button
                            type="button"
                            onClick={() => openAlbum(selectedAlbum)}
                            className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-pearl transition hover:bg-white/[0.05]"
                          >
                            Try again
                          </button>
                        </div>
                      ) : albumTracks?.length ? (
                        <TrackList tracks={albumTracks} showAlbum={false} />
                      ) : (
                        <p className="px-2 py-4 text-xs text-silver/65">
                          This album has no preview clips available.
                        </p>
                      )}
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <EmptyState query={query} label="albums" />
            )
          ) : artists.length ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {artists.map((artist) => (
                  <button
                    key={artist.id}
                    type="button"
                    onClick={() => openArtist(artist)}
                    aria-pressed={selectedArtist?.id === artist.id}
                    className={`flex items-center gap-4 rounded-[1.4rem] border p-4 text-left backdrop-blur-xl transition duration-300 hover:-translate-y-0.5 ${
                      selectedArtist?.id === artist.id
                        ? "border-champagne/35 bg-champagne/[0.08]"
                        : "border-white/[0.08] bg-white/[0.03] hover:border-white/20"
                    }`}
                  >
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-champagne/20 bg-gradient-to-br from-champagne/20 to-rose/10 text-champagne">
                      <UserRound className="h-6 w-6" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-pearl">{artist.name}</span>
                      <span className="mt-0.5 block truncate text-xs text-silver/65">
                        {artist.genre ?? "Artist"} · top songs
                      </span>
                    </span>
                  </button>
                ))}
              </div>

              {selectedArtist ? (
                <div className="mt-6 rounded-[1.75rem] border border-champagne/20 bg-white/[0.035] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-champagne/75">
                        Artist
                      </p>
                      <h2 className="truncate font-display text-2xl text-pearl">
                        {selectedArtist.name}
                      </h2>
                      <p className="text-xs text-silver/70">
                        Top songs from the Apple Music catalogue
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {artistStatus === "ready" && artistTracks?.length ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (artistTracks?.length) player.playQueue(artistTracks, 0);
                          }}
                          className="btn-primary px-4 py-2 text-xs"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" /> Play top songs
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          detailToken.current += 1;
                          setSelectedArtist(null);
                          setArtistStatus("idle");
                        }}
                        aria-label="Close artist details"
                        className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-silver transition hover:text-pearl"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4">
                    {artistStatus === "loading" ? (
                      <p className="flex items-center gap-2 px-2 py-6 text-xs text-silver/65">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading top songs…
                      </p>
                    ) : artistStatus === "error" ? (
                      <div className="flex flex-wrap items-center gap-3 px-2 py-4 text-xs text-silver/75">
                        <span>{artistError ?? "Top songs could not be loaded."}</span>
                        <button
                          type="button"
                          onClick={() => openArtist(selectedArtist)}
                          className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-pearl transition hover:bg-white/[0.05]"
                        >
                          Try again
                        </button>
                      </div>
                    ) : artistTracks?.length ? (
                      <TrackList tracks={artistTracks} showAlbum />
                    ) : (
                      <p className="px-2 py-4 text-xs text-silver/65">
                        No preview clips are available for this artist.
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <EmptyState query={query} label="artists" />
          )}
        </section>

        <p className="mt-6 flex items-start gap-2 text-[11px] leading-relaxed text-silver/55">
          <ArrowLeft className="mt-0.5 hidden h-3 w-3 shrink-0" />
          Search results, album track lists and artist top songs are fetched live from Apple&apos;s
          public iTunes catalogue. Preview clips are about 30 seconds long.
        </p>
      </div>
    </main>
  );
}

function EmptyState({ query, label }: { query: string; label: string }) {
  return (
    <div className="rounded-[1.75rem] border border-white/[0.08] bg-white/[0.025] px-4 py-12 text-center">
      <p className="text-sm text-pearl">No {label} found for “{query}”.</p>
      <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-silver/70">
        Check the spelling, try a shorter name, or switch to another tab above.
      </p>
    </div>
  );
}
