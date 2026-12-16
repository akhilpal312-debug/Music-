/**
 * Real music data for the web player.
 *
 * Everything here comes from live public services, never from bundled sample
 * data: the official Apple iTunes Search / Lookup API for songs, albums and
 * artists, Apple Music's most-played feed (through /api/music/chart), and
 * LRCLIB for lyrics (through /api/music/lyrics). Playback uses the official
 * ~30 second preview clips that those catalogue results carry.
 */

const ITUNES = "https://itunes.apple.com";
const DEFAULT_COUNTRY = "IN";

export type Track = {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  album: string;
  albumId?: string;
  artwork: string;
  previewUrl?: string;
  durationMs: number;
  releaseDate?: string;
  genre?: string;
  trackViewUrl?: string;
  chartCountry?: string;
  needsPreview?: boolean;
  explicit?: boolean;
};

export type AlbumResult = {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  artwork: string;
  trackCount: number;
  releaseDate?: string;
  genre?: string;
  trackViewUrl?: string;
};

export type ArtistResult = {
  id: string;
  name: string;
  genre?: string;
  trackViewUrl?: string;
};

export type LyricsResult = {
  ok: boolean;
  found: boolean;
  provider: string;
  title?: string;
  artist?: string;
  album?: string;
  synced: boolean;
  lines: string[];
  sourceUrl?: string;
  message?: string;
  error?: string;
};

export type UserPlaylist = {
  id: string;
  name: string;
  tracks: Track[];
  createdAt: number;
};

export type MixDef = {
  id: string;
  title: string;
  subtitle: string;
  kind: "chart" | "search";
  country?: string;
  query?: string;
  accent: string;
};

export const MIXES: MixDef[] = [
  {
    id: "top-in",
    title: "Popular · India",
    subtitle: "Live picks for India: Apple Music's chart when available, otherwise a live catalogue search.",
    kind: "chart",
    country: "in",
    accent: "from-amber-300/25 via-orange-400/10 to-transparent",
  },
  {
    id: "top-us",
    title: "Popular · Worldwide",
    subtitle: "Live picks for the world: the most-played chart when available, otherwise a catalogue search.",
    kind: "chart",
    country: "us",
    accent: "from-sky-300/25 via-indigo-400/10 to-transparent",
  },
  {
    id: "hindi",
    title: "Hindi Hits",
    subtitle: "A live catalogue search for Hindi hits, updated with the music itself.",
    kind: "search",
    query: "hindi hits",
    accent: "from-rose-300/25 via-fuchsia-400/10 to-transparent",
  },
  {
    id: "romantic",
    title: "Romantic Evening",
    subtitle: "Slow, warm songs for the end of a long day.",
    kind: "search",
    query: "romantic love songs",
    accent: "from-pink-300/25 via-rose-500/10 to-transparent",
  },
  {
    id: "chill",
    title: "Chill & Lofi",
    subtitle: "Quiet beats and soft focus for work, study or rest.",
    kind: "search",
    query: "lofi chill",
    accent: "from-teal-300/25 via-emerald-500/10 to-transparent",
  },
  {
    id: "workout",
    title: "Workout Energy",
    subtitle: "Fast, loud tracks to keep you moving.",
    kind: "search",
    query: "workout motivation songs",
    accent: "from-orange-300/25 via-red-500/10 to-transparent",
  },
  {
    id: "punjabi",
    title: "Punjabi Beats",
    subtitle: "Punjabi songs and bangers from the live catalogue.",
    kind: "search",
    query: "punjabi hits",
    accent: "from-lime-300/25 via-green-500/10 to-transparent",
  },
  {
    id: "devotional",
    title: "Devotional",
    subtitle: "Peaceful devotional songs and bhajans.",
    kind: "search",
    query: "devotional bhajan",
    accent: "from-yellow-300/25 via-amber-600/10 to-transparent",
  },
];

function text(value: unknown): string {
  return typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
}

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0;
}

/** Ask Apple's image CDN for a sharper square of the same cover. */
export function upgradeArtwork(raw: string, size = 600): string {
  if (!raw) return "";
  return raw.replace(/\/\d+x\d+(?:bb)?\.(jpg|jpeg|png|webp)$/i, `/${size}x${size}bb.jpg`);
}

function normalizeSong(raw: Record<string, unknown>, country = DEFAULT_COUNTRY): Track | null {
  const id = text(raw.trackId);
  const title = text(raw.trackName);
  if (!id || !title) return null;

  const previewUrl = text(raw.previewUrl) || undefined;
  const artworkRaw =
    text(raw.artworkUrl100) || text(raw.artworkUrl60) || text(raw.artworkUrl30) || "";

  return {
    id,
    title,
    artist: text(raw.artistName) || "Unknown artist",
    artistId: text(raw.artistId) || undefined,
    album: text(raw.collectionName),
    albumId: text(raw.collectionId) || undefined,
    artwork: upgradeArtwork(artworkRaw),
    previewUrl,
    durationMs: num(raw.trackTimeMillis),
    releaseDate: text(raw.releaseDate) || undefined,
    genre: text(raw.primaryGenreName) || undefined,
    trackViewUrl: text(raw.trackViewUrl) || undefined,
    chartCountry: country.toLowerCase(),
    needsPreview: !previewUrl,
    explicit:
      text(raw.trackExplicitness) === "explicit" ||
      text(raw.collectionExplicitness) === "explicit",
  };
}

type ItunesResponse = { resultCount?: number; results?: Record<string, unknown>[] };

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Music service answered ${res.status}`);
  return (await res.json()) as T;
}

export async function searchTracks(
  term: string,
  options: { limit?: number; country?: string; signal?: AbortSignal } = {},
): Promise<Track[]> {
  const q = term.trim();
  if (!q) return [];
  const limit = Math.min(50, Math.max(1, options.limit ?? 25));
  const country = (options.country ?? DEFAULT_COUNTRY).toUpperCase();
  const url = `${ITUNES}/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=${limit}&country=${country}`;
  const data = await getJson<ItunesResponse>(url, options.signal);
  return (data.results ?? [])
    .map((row) => normalizeSong(row, country))
    .filter((track): track is Track => Boolean(track && track.previewUrl));
}

export async function searchAlbums(
  term: string,
  options: { limit?: number; country?: string; signal?: AbortSignal } = {},
): Promise<AlbumResult[]> {
  const q = term.trim();
  if (!q) return [];
  const limit = Math.min(50, Math.max(1, options.limit ?? 18));
  const country = (options.country ?? DEFAULT_COUNTRY).toUpperCase();
  const url = `${ITUNES}/search?term=${encodeURIComponent(q)}&media=music&entity=album&limit=${limit}&country=${country}`;
  const data = await getJson<ItunesResponse>(url, options.signal);
  return (data.results ?? [])
    .map((raw) => ({
      id: text(raw.collectionId),
      title: text(raw.collectionName),
      artist: text(raw.artistName) || "Unknown artist",
      artistId: text(raw.artistId) || undefined,
      artwork: upgradeArtwork(text(raw.artworkUrl100) || text(raw.artworkUrl60)),
      trackCount: num(raw.trackCount),
      releaseDate: text(raw.releaseDate) || undefined,
      genre: text(raw.primaryGenreName) || undefined,
      trackViewUrl: text(raw.collectionViewUrl) || undefined,
    }))
    .filter((album) => album.id && album.title);
}

export async function searchArtists(
  term: string,
  options: { limit?: number; country?: string; signal?: AbortSignal } = {},
): Promise<ArtistResult[]> {
  const q = term.trim();
  if (!q) return [];
  const limit = Math.min(50, Math.max(1, options.limit ?? 18));
  const country = (options.country ?? DEFAULT_COUNTRY).toUpperCase();
  const url = `${ITUNES}/search?term=${encodeURIComponent(q)}&media=music&entity=musicArtist&limit=${limit}&country=${country}`;
  const data = await getJson<ItunesResponse>(url, options.signal);
  return (data.results ?? [])
    .map((raw) => ({
      id: text(raw.artistId),
      name: text(raw.artistName),
      genre: text(raw.primaryGenreName) || undefined,
      trackViewUrl: text(raw.artistLinkUrl) || undefined,
    }))
    .filter((artist) => artist.id && artist.name);
}

export async function lookupAlbumTracks(
  albumId: string,
  options: { country?: string; limit?: number; signal?: AbortSignal } = {},
): Promise<Track[]> {
  if (!/^\d+$/.test(albumId)) return [];
  const country = (options.country ?? DEFAULT_COUNTRY).toUpperCase();
  const limit = Math.min(100, Math.max(1, options.limit ?? 50));
  const url = `${ITUNES}/lookup?id=${encodeURIComponent(albumId)}&entity=song&limit=${limit}&country=${country}`;
  const data = await getJson<ItunesResponse>(url, options.signal);
  return (data.results ?? [])
    .filter((raw) => text(raw.wrapperType) !== "collection")
    .map((row) => normalizeSong(row, country))
    .filter((track): track is Track => Boolean(track && track.previewUrl));
}

export async function lookupArtistTracks(
  artistId: string,
  options: { country?: string; limit?: number; signal?: AbortSignal } = {},
): Promise<Track[]> {
  if (!/^\d+$/.test(artistId)) return [];
  const country = (options.country ?? DEFAULT_COUNTRY).toUpperCase();
  const limit = Math.min(50, Math.max(1, options.limit ?? 15));
  const url = `${ITUNES}/lookup?id=${encodeURIComponent(artistId)}&entity=song&limit=${limit}&country=${country}`;
  const data = await getJson<ItunesResponse>(url, options.signal);
  return (data.results ?? [])
    .filter((raw) => text(raw.wrapperType) !== "artist")
    .map((row) => normalizeSong(row, country))
    .filter((track): track is Track => Boolean(track && track.previewUrl));
}

export type ChartResult = {
  tracks: Track[];
  updated: string | null;
  title: string;
  source: string;
  kind?: "chart" | "search";
};

export async function getChart(
  country = "in",
  limit = 25,
  signal?: AbortSignal,
): Promise<ChartResult> {
  const res = await fetch(
    `/api/music/chart?country=${encodeURIComponent(country)}&limit=${limit}`,
    { signal, headers: { Accept: "application/json" } },
  );
  const json = (await res.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    updated?: string | null;
    title?: string;
    source?: string;
    kind?: "chart" | "search";
    tracks?: Track[];
  } | null;

  if (!res.ok || !json?.ok || !Array.isArray(json.tracks)) {
    throw new Error(json?.error ?? "Live music picks could not be loaded right now.");
  }
  return {
    tracks: json.tracks,
    updated: json.updated ?? null,
    title: json.title ?? "Popular picks",
    source: json.source ?? "Apple Music catalogue",
    kind: json.kind,
  };
}

const resolvedPreviews = new Map<string, Track>();

/**
 * Chart entries arrive without audio. This resolves the official preview for
 * one entry through the iTunes lookup API, once per session.
 */
export async function resolvePlayable(track: Track, signal?: AbortSignal): Promise<Track> {
  if (track.previewUrl) return track;

  const cached = resolvedPreviews.get(track.id);
  if (cached) {
    return {
      ...cached,
      ...track,
      previewUrl: cached.previewUrl,
      artwork: track.artwork || cached.artwork,
      album: track.album || cached.album,
      durationMs: track.durationMs || cached.durationMs,
      needsPreview: false,
    };
  }

  if (!/^\d+$/.test(track.id)) return track;
  const country = (track.chartCountry || "in").toUpperCase();
  const url = `${ITUNES}/lookup?id=${encodeURIComponent(track.id)}&entity=song&limit=5&country=${country}`;
  const data = await getJson<ItunesResponse>(url, signal);
  const match = (data.results ?? [])
    .map((row) => normalizeSong(row, country))
    .find((candidate): candidate is Track => Boolean(candidate?.previewUrl));

  if (!match) return track;

  const merged: Track = {
    ...track,
    ...match,
    artwork: track.artwork || match.artwork,
    album: track.album || match.album,
    artistId: track.artistId || match.artistId,
    needsPreview: false,
  };
  resolvedPreviews.set(track.id, merged);
  return merged;
}

export async function getLyrics(track: Track, signal?: AbortSignal): Promise<LyricsResult> {
  const params = new URLSearchParams({
    title: track.title,
    artist: track.artist,
    album: track.album || "",
    duration: String(track.durationMs || 0),
  });
  const res = await fetch(`/api/music/lyrics?${params.toString()}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  const json = (await res.json().catch(() => null)) as LyricsResult | null;
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error ?? "Lyrics could not be loaded right now.");
  }
  return json;
}

export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const total = Math.floor(sec);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function artworkUrl(track: Pick<Track, "artwork"> | null | undefined): string {
  return track?.artwork || "/img/logo.png";
}
