import { json, type FunctionContext } from "../../_lib/http";

/**
 * Discovery picks from Apple's public catalogue.
 *
 * First choice is Apple Music's most-played feed. That feed refuses some
 * data-centre requests (Cloudflare workers get a 403), so when it is not
 * available the function falls back to a live iTunes Search for popular songs
 * in the same country. The `source` and `title` fields say which one answered,
 * and the page labels it that way. Nothing is bundled or invented.
 */

const ALLOWED_COUNTRIES = new Set(["in", "us", "gb", "ca", "au"]);

const FALLBACK_TERMS: Record<string, string> = {
  in: "bollywood top hits",
  us: "top hits",
  gb: "top hits",
  ca: "top hits",
  au: "top hits",
};

type RssSong = {
  id?: string;
  name?: string;
  artistName?: string;
  artistId?: string;
  artworkUrl100?: string;
  releaseDate?: string;
  url?: string;
};

type ItunesSong = Record<string, unknown>;

type CacheEntry = { expires: number; body: unknown };

const cache = new Map<string, CacheEntry>();
const CACHE_MS = 10 * 60 * 1000;

function upgradeArtwork(raw: string): string {
  if (!raw) return "";
  return raw.replace(/\/\d+x\d+(?:bb)?\.(jpg|jpeg|png|webp)$/i, "/600x600bb.jpg");
}

function text(value: unknown): string {
  return typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
}

function fromFeed(song: RssSong, index: number, country: string) {
  return {
    id: String(song.id ?? `picks-${country}-${index}`),
    title: song.name ?? "Untitled",
    artist: song.artistName ?? "Unknown artist",
    artistId: song.artistId ? String(song.artistId) : undefined,
    album: "",
    artwork: upgradeArtwork(song.artworkUrl100 ?? ""),
    durationMs: 0,
    releaseDate: song.releaseDate,
    trackViewUrl: song.url,
    chartCountry: country,
    needsPreview: true,
  };
}

function fromItunes(song: ItunesSong, country: string) {
  const id = text(song.trackId);
  const title = text(song.trackName);
  if (!id || !title) return null;
  return {
    id,
    title,
    artist: text(song.artistName) || "Unknown artist",
    artistId: text(song.artistId) || undefined,
    album: text(song.collectionName),
    albumId: text(song.collectionId) || undefined,
    artwork: upgradeArtwork(text(song.artworkUrl100) || text(song.artworkUrl60)),
    previewUrl: text(song.previewUrl) || undefined,
    durationMs: Number(song.trackTimeMillis) || 0,
    releaseDate: text(song.releaseDate) || undefined,
    genre: text(song.primaryGenreName) || undefined,
    trackViewUrl: text(song.trackViewUrl) || undefined,
    chartCountry: country,
    needsPreview: !song.previewUrl,
    explicit: text(song.trackExplicitness) === "explicit",
  };
}

async function fromChartFeed(country: string, limit: number) {
  // rss.applemarketingtools.com redirects to this canonical host. Calling the
  // host directly avoids a redirect hop inside the worker.
  const res = await fetch(
    `https://rss.marketingtools.apple.com/api/v2/${country}/music/most-played/${limit}/songs.json`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
    },
  );
  if (!res.ok) throw new Error(`Apple Music feed answered ${res.status}`);

  const data = (await res.json()) as {
    feed?: { title?: string; updated?: string; results?: RssSong[] };
  };
  const results = data.feed?.results;
  if (!Array.isArray(results) || results.length === 0) {
    throw new Error("Apple Music sent an unexpected feed.");
  }

  return {
    ok: true,
    country,
    title: data.feed?.title ?? "Top Songs",
    updated: data.feed?.updated ?? null,
    source: "Apple Music most-played feed",
    kind: "chart" as const,
    tracks: results.map((song, index) => fromFeed(song, index, country)),
  };
}

async function fromCatalogueSearch(country: string, limit: number) {
  const term = FALLBACK_TERMS[country] ?? "top hits";
  const res = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=${limit}&country=${country.toUpperCase()}`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
    },
  );
  if (!res.ok) throw new Error(`Apple catalogue answered ${res.status}`);

  const data = (await res.json()) as { results?: ItunesSong[] };
  const tracks = (data.results ?? [])
    .map((song) => fromItunes(song, country))
    .filter((track): track is NonNullable<typeof track> => Boolean(track));
  if (tracks.length === 0) throw new Error("The Apple catalogue returned no songs.");

  return {
    ok: true,
    country,
    title: country === "in" ? "Popular picks · India" : "Popular picks · Worldwide",
    updated: null,
    source: "Apple Music catalogue search",
    kind: "search" as const,
    tracks,
  };
}

export async function onRequestGet(context: FunctionContext): Promise<Response> {
  const url = new URL(context.request.url);
  const country = (url.searchParams.get("country") ?? "in").toLowerCase();
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 25));

  if (!ALLOWED_COUNTRIES.has(country)) {
    return json({ ok: false, error: "Unsupported discovery country." }, 400);
  }

  const key = `${country}:${limit}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) {
    return json(hit.body, 200, { "Cache-Control": "public, max-age=300" });
  }

  let feedError: unknown = null;
  try {
    const body = await fromChartFeed(country, limit);
    cache.set(key, { expires: Date.now() + CACHE_MS, body });
    return json(body, 200, { "Cache-Control": "public, max-age=300" });
  } catch (error) {
    feedError = error;
    console.warn("Apple Music feed unavailable, using catalogue search instead", error);
  }

  try {
    const body = await fromCatalogueSearch(country, limit);
    cache.set(key, { expires: Date.now() + CACHE_MS, body });
    return json(body, 200, { "Cache-Control": "public, max-age=300" });
  } catch (error) {
    console.error("Discovery failed", feedError, error);
    return json(
      { ok: false, error: "Music discovery could not be loaded right now." },
      502,
    );
  }
}
