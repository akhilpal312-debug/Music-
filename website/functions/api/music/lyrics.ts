import { json, type FunctionContext } from "../../_lib/http";

/**
 * Lyrics lookup through LRCLIB, the open lyrics database the Android app also
 * uses. LRCLIB asks clients to identify themselves with a User-Agent, which a
 * browser cannot set, so the lookup runs here and the result is cached.
 */

const LRCLIB = "https://lrclib.net/api";
const USER_AGENT = "Comfort-Music-Web/1.0 (https://comfort-music.pages.dev)";

type LrcCandidate = {
  id?: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
};

type CacheEntry = { expires: number; body: unknown };
const cache = new Map<string, CacheEntry>();
const CACHE_MS = 30 * 60 * 1000;

function cleanTitle(title: string): string {
  return title
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\s+-\s+(from|remaster(ed)?|live|radio edit|single version|bonus track).*$/i, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function primaryArtist(artist: string): string {
  return (
    artist
      .split(/,| & | feat\.? | ft\.? | with /i)[0]
      ?.replace(/\s+/g, " ")
      .trim() || artist.trim()
  );
}

function normalise(value: string | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[^a-z0-9\u00c0-\u024f\u0900-\u097f\u0600-\u06ff\u3040-\u30ff\u4e00-\u9fff]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseLrc(raw: string): string[] {
  const timed: { time: number; text: string }[] = [];
  for (const rawLine of raw.split(/\r?\n/)) {
    const stamps = [...rawLine.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{2,3}))?\]/g)];
    if (!stamps.length) continue;
    const text = rawLine.replace(/\[[^\]]*\]/g, "").trim();
    if (!text) continue;
    for (const stamp of stamps) {
      const minutes = Number(stamp[1]);
      const seconds = Number(stamp[2]);
      const fraction = (stamp[3] ?? "0").padEnd(3, "0").slice(0, 3);
      timed.push({ time: minutes * 60 + seconds + Number(fraction) / 1000, text });
    }
  }
  timed.sort((a, b) => a.time - b.time);
  return timed.map((line) => line.text);
}

async function lrclib(path: string): Promise<unknown | null> {
  const res = await fetch(`${LRCLIB}${path}`, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`LRCLIB answered ${res.status}`);
  return res.json();
}

function pickBest(
  candidates: LrcCandidate[],
  title: string,
  artist: string,
  album: string,
  durationSec: number,
): LrcCandidate | null {
  const wantedTitle = normalise(cleanTitle(title));
  const wantedRawTitle = normalise(title);
  const wantedAlbum = normalise(album);
  const wantedArtist = normalise(artist);
  const wantedPrimary = normalise(primaryArtist(artist));

  let best: LrcCandidate | null = null;
  let bestScore = -1;

  for (const item of candidates) {
    if (!item || item.instrumental) continue;
    if (!item.syncedLyrics?.trim() && !item.plainLyrics?.trim()) continue;

    let score = 0;
    const itemTitle = normalise(item.trackName);
    const itemArtist = normalise(item.artistName);
    const itemAlbum = normalise(item.albumName);

    if (itemTitle && (itemTitle === wantedTitle || itemTitle === wantedRawTitle)) score += 4;
    else if (itemTitle && wantedTitle && (itemTitle.includes(wantedTitle) || wantedTitle.includes(itemTitle))) score += 2;

    if (itemArtist && wantedPrimary && itemArtist.includes(wantedPrimary)) score += 3;
    else if (itemArtist && wantedArtist && (itemArtist.includes(wantedArtist) || wantedArtist.includes(itemArtist))) score += 2;

    if (itemAlbum && wantedAlbum && itemAlbum === wantedAlbum) score += 1;

    if (item.syncedLyrics?.trim()) score += 1;

    if (durationSec > 0 && item.duration && item.duration > 0) {
      const diff = Math.abs(item.duration - durationSec);
      if (diff <= 3) score += 4;
      else if (diff <= 8) score += 2;
      else if (diff > 30) score -= 2;
    }

    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  return best;
}

function buildResult(item: LrcCandidate | null, title: string, artist: string) {
  if (!item) {
    return {
      ok: true,
      found: false,
      provider: "LRCLIB",
      title,
      artist,
      synced: false,
      lines: [] as string[],
      message: "Lyrics are not available for this song in the open LRCLIB database.",
    };
  }

  let lines: string[] = [];
  let synced = false;
  if (item.syncedLyrics?.trim()) {
    lines = parseLrc(item.syncedLyrics);
    synced = lines.length > 0;
  }
  if (!lines.length && item.plainLyrics?.trim()) {
    lines = item.plainLyrics
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    synced = false;
  }

  return {
    ok: true,
    found: lines.length > 0,
    provider: "LRCLIB",
    title: item.trackName ?? title,
    artist: item.artistName ?? artist,
    album: item.albumName ?? "",
    synced,
    lines,
    sourceUrl: "https://lrclib.net",
    message: lines.length ? undefined : "Lyrics are not available for this song.",
  };
}

export async function onRequestGet(context: FunctionContext): Promise<Response> {
  const url = new URL(context.request.url);
  const title = (url.searchParams.get("title") ?? "").trim().slice(0, 160);
  const artist = (url.searchParams.get("artist") ?? "").trim().slice(0, 160);
  const album = (url.searchParams.get("album") ?? "").trim().slice(0, 160);
  const durationSec = Math.max(0, (Number(url.searchParams.get("duration")) || 0) / 1000);

  if (!title || !artist) {
    return json({ ok: false, error: "A song title and artist are needed." }, 400);
  }

  const key = `${title}|${artist}|${album}|${Math.round(durationSec)}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) {
    return json(hit.body);
  }

  try {
    const paths: string[] = [];
    const cleaned = cleanTitle(title) || title;
    const primary = primaryArtist(artist);
    const add = (path: string) => {
      if (!paths.includes(path)) paths.push(path);
    };

    const query = (track: string, who: string) =>
      `/search?track_name=${encodeURIComponent(track)}&artist_name=${encodeURIComponent(who)}`;

    add(query(cleaned, primary));
    if (cleaned !== title || primary !== artist) add(query(cleaned, artist));
    if (cleaned !== title) add(query(title, primary));
    add(`/search?q=${encodeURIComponent(`${cleaned} ${primary}`.trim())}`);

    let best: LrcCandidate | null = null;
    for (const path of paths) {
      const raw = await lrclib(path);
      const list = Array.isArray(raw) ? (raw as LrcCandidate[]) : raw ? [raw as LrcCandidate] : [];
      const picked = pickBest(list, title, artist, album, durationSec);
      if (picked) {
        best = picked;
        // A strong match with the right length is good enough to stop asking.
        if (
          normalise(picked.trackName) === normalise(cleaned) &&
          (!durationSec || !picked.duration || Math.abs(picked.duration - durationSec) <= 4)
        ) {
          break;
        }
      }
    }

    const body = buildResult(best, title, artist);
    cache.set(key, { expires: Date.now() + CACHE_MS, body });
    return json(body);
  } catch (error) {
    console.error("Lyrics lookup failed", error);
    return json(
      {
        ok: false,
        error: "Lyrics could not be loaded right now. Please try again.",
        provider: "LRCLIB",
        found: false,
        lines: [],
      },
      502,
    );
  }
}
