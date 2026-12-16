"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  resolvePlayable,
  type Track,
  type UserPlaylist,
} from "@/lib/music";

export type RepeatMode = "off" | "all" | "one";

type PlayerContextValue = {
  queue: Track[];
  index: number;
  current: Track | null;
  isPlaying: boolean;
  isLoading: boolean;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  expanded: boolean;
  error: string | null;
  favorites: Track[];
  playlists: UserPlaylist[];
  hydrated: boolean;

  playQueue: (tracks: Track[], startIndex?: number) => void;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setExpanded: (value: boolean) => void;

  playAt: (queueIndex: number) => void;
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeFromQueue: (queueIndex: number) => void;
  moveInQueue: (from: number, to: number) => void;
  clearQueue: () => void;

  toggleFavorite: (track: Track) => void;
  isFavorite: (trackId: string) => boolean;
  createPlaylist: (name: string) => string;
  deletePlaylist: (id: string) => void;
  renamePlaylist: (id: string, name: string) => void;
  addToPlaylist: (id: string, track: Track) => boolean;
  removeFromPlaylist: (id: string, trackId: string) => void;
};

type ProgressContextValue = {
  currentTime: number;
  duration: number;
  seek: (seconds: number) => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);
const PlayerProgressContext = createContext<ProgressContextValue | null>(null);

const FAVORITES_KEY = "comfort.favorites.v1";
const PLAYLISTS_KEY = "comfort.playlists.v1";
const VOLUME_KEY = "comfort.volume.v1";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isTrack(value: unknown): value is Track {
  if (!value || typeof value !== "object") return false;
  const track = value as Partial<Track>;
  return typeof track.id === "string" && typeof track.title === "string";
}

function loadFavorites(): Track[] {
  const raw = readJson<unknown>(FAVORITES_KEY, []);
  return Array.isArray(raw) ? raw.filter(isTrack) : [];
}

function loadPlaylists(): UserPlaylist[] {
  const raw = readJson<unknown>(PLAYLISTS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Partial<UserPlaylist> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      id: String(item.id ?? `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`),
      name: String(item.name ?? "My Playlist").slice(0, 60),
      createdAt: Number(item.createdAt) || Date.now(),
      tracks: Array.isArray(item.tracks) ? item.tracks.filter(isTrack) : [],
    }));
}

function newPlaylistId(): string {
  return `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadTokenRef = useRef(0);
  const nextRef = useRef<(auto?: boolean) => void>(() => undefined);
  const previousRef = useRef<() => void>(() => undefined);
  const togglePlayRef = useRef<() => void>(() => undefined);
  const seekRef = useRef<(seconds: number) => void>(() => undefined);

  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [favorites, setFavorites] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<UserPlaylist[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const queueRef = useRef<Track[]>([]);
  const indexRef = useRef(-1);
  const repeatRef = useRef<RepeatMode>("off");
  const shuffleRef = useRef(false);
  const favoritesRef = useRef<Track[]>([]);
  const playlistsRef = useRef<UserPlaylist[]>([]);
  const playedRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);
  useEffect(() => {
    repeatRef.current = repeat;
  }, [repeat]);
  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);

  const current = index >= 0 && index < queue.length ? queue[index] : null;

  const commitQueue = useCallback((next: Track[]) => {
    queueRef.current = next;
    setQueue(next);
  }, []);

  const commitIndex = useCallback((next: number) => {
    indexRef.current = next;
    setIndex(next);
  }, []);

  const commitFavorites = useCallback((next: Track[]) => {
    favoritesRef.current = next;
    setFavorites(next);
  }, []);

  const commitPlaylists = useCallback((next: UserPlaylist[]) => {
    playlistsRef.current = next;
    setPlaylists(next);
  }, []);

  const stopPlayback = useCallback(() => {
    loadTokenRef.current += 1;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const loadTrack = useCallback(async (track: Track, autoPlay = true) => {
    const token = ++loadTokenRef.current;
    setError(null);
    setIsLoading(true);

    try {
      const playable = await resolvePlayable(track);
      if (token !== loadTokenRef.current) return;

      setQueue((previous) =>
        previous.map((item) =>
          item.id === track.id
            ? {
                ...item,
                previewUrl: playable.previewUrl,
                artwork: item.artwork || playable.artwork,
                album: item.album || playable.album,
                albumId: item.albumId || playable.albumId,
                artistId: item.artistId || playable.artistId,
                durationMs: item.durationMs || playable.durationMs,
                genre: item.genre || playable.genre,
                needsPreview: false,
              }
            : item,
        ),
      );

      setCurrentTime(0);
      setDuration((playable.durationMs || 0) / 1000);

      const audio = audioRef.current;
      if (!audio) {
        setIsLoading(false);
        return;
      }

      if (!playable.previewUrl) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        setIsLoading(false);
        setIsPlaying(false);
        setError("No audio preview is available for this song.");
        return;
      }

      audio.src = playable.previewUrl;
      audio.load();

      if (autoPlay) {
        await audio.play();
      } else {
        setIsLoading(false);
      }
    } catch (failure) {
      if (token !== loadTokenRef.current) return;
      setIsLoading(false);
      setIsPlaying(false);
      const name = failure instanceof Error ? failure.name : "";
      if (name === "AbortError") return;
      setError(
        name === "NotAllowedError"
          ? "Tap play to start listening."
          : "This preview could not be started. Check your connection and try again.",
      );
    }
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    try {
      const stored = Number(window.localStorage.getItem(VOLUME_KEY));
      if (Number.isFinite(stored) && stored >= 0 && stored <= 1) {
        audio.volume = stored;
        setVolumeState(stored);
      } else {
        audio.volume = 0.85;
      }
    } catch {
      audio.volume = 0.85;
    }

    const onTime = () => setCurrentTime(Number.isFinite(audio.currentTime) ? audio.currentTime : 0);
    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
    };
    const onPlaying = () => {
      setIsLoading(false);
      setIsPlaying(true);
      setError(null);
    };
    const onPause = () => setIsPlaying(false);
    const onWaiting = () => setIsLoading(true);
    const onEnded = () => nextRef.current(true);
    const onError = () => {
      if (!audio.getAttribute("src")) return;
      setIsLoading(false);
      setIsPlaying(false);
      setError("This preview could not be played. Try another song or check your connection.");
    };

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("durationchange", onMeta);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.volume = volume;
      audio.muted = muted;
    }
    if (!hydrated) return;
    try {
      window.localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {
      // Private mode can refuse storage. Playback still works.
    }
  }, [volume, muted, hydrated]);

  // Load saved favorites and playlists from this browser only.
  useEffect(() => {
    const savedFavorites = loadFavorites();
    const savedPlaylists = loadPlaylists();
    favoritesRef.current = savedFavorites;
    playlistsRef.current = savedPlaylists;
    setFavorites(savedFavorites);
    setPlaylists(savedPlaylists);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Storage is optional.
    }
  }, [favorites, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists));
    } catch {
      // Storage is optional.
    }
  }, [playlists, hydrated]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    const track = queueRef.current[indexRef.current] ?? null;
    if (!audio || !track) return;

    if (audio.paused) {
      setError(null);
      if (!audio.getAttribute("src")) {
        void loadTrack(track, true);
        return;
      }
      setIsLoading(true);
      void audio.play().catch((failure: unknown) => {
        setIsLoading(false);
        const name = failure instanceof Error ? failure.name : "";
        if (name === "AbortError") return;
        setError(
          name === "NotAllowedError"
            ? "Tap play to start listening."
            : "This preview could not be played. Try again.",
        );
      });
    } else {
      audio.pause();
    }
  }, [loadTrack]);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.getAttribute("src")) return;
    const max = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : seconds;
    const next = Math.min(Math.max(0, seconds), max);
    try {
      audio.currentTime = next;
      setCurrentTime(next);
    } catch {
      // Seeking before metadata is ready is ignored.
    }
  }, []);

  const goNext = useCallback(
    (auto = false) => {
      const q = queueRef.current;
      const i = indexRef.current;
      if (!q.length) return;
      const audio = audioRef.current;

      // Repeat one applies only when a song ends by itself.
      if (auto && repeatRef.current === "one") {
        if (audio && audio.getAttribute("src")) {
          audio.currentTime = 0;
          void audio.play().catch(() => undefined);
        } else if (i >= 0) {
          void loadTrack(q[i], true);
        }
        return;
      }

      let nextIndex = -1;

      if (shuffleRef.current) {
        const candidates = q.map((_, position) => position).filter((position) => position !== i && !playedRef.current.has(position));
        if (candidates.length) {
          nextIndex = candidates[Math.floor(Math.random() * candidates.length)];
        } else if (repeatRef.current === "all" && q.length > 0) {
          playedRef.current = new Set();
          nextIndex = q.length > 1 ? (i + 1) % q.length : 0;
        }
      } else if (i >= 0 && i + 1 < q.length) {
        nextIndex = i + 1;
      } else if (repeatRef.current === "all" && q.length > 0) {
        nextIndex = 0;
      }

      if (nextIndex < 0) {
        if (auto) {
          setIsPlaying(false);
          return;
        }
        // Manual Next on the last song restarts it instead of doing nothing.
        if (audio && i >= 0) {
          if (audio.getAttribute("src")) {
            audio.currentTime = 0;
            void audio.play().catch(() => undefined);
          } else {
            void loadTrack(q[i], true);
          }
        }
        return;
      }

      if (shuffleRef.current) {
        if (playedRef.current.size === 0) playedRef.current.add(i);
        playedRef.current.add(nextIndex);
      }
      commitIndex(nextIndex);
      void loadTrack(q[nextIndex], true);
    },
    [commitIndex, loadTrack],
  );

  useEffect(() => {
    nextRef.current = goNext;
  }, [goNext]);
  useEffect(() => {
    togglePlayRef.current = togglePlay;
  }, [togglePlay]);
  useEffect(() => {
    seekRef.current = seek;
  }, [seek]);

  const previous = useCallback(() => {
    const q = queueRef.current;
    const i = indexRef.current;
    const audio = audioRef.current;
    if (!q.length) return;
    if (audio && audio.getAttribute("src") && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    let previousIndex = i - 1;
    if (previousIndex < 0) previousIndex = repeatRef.current === "all" ? q.length - 1 : 0;
    commitIndex(previousIndex);
    if (shuffleRef.current) playedRef.current.add(previousIndex);
    void loadTrack(q[previousIndex], true);
  }, [commitIndex, loadTrack]);

  useEffect(() => {
    previousRef.current = previous;
  }, [previous]);

  const playQueue = useCallback(
    (tracks: Track[], startIndex = 0) => {
      if (!tracks.length) return;
      const chosen = Math.min(Math.max(0, startIndex), tracks.length - 1);
      const currentQueue = queueRef.current;
      const sameQueue =
        currentQueue.length === tracks.length &&
        currentQueue.every((track, position) => track.id === tracks[position].id);

      if (sameQueue && chosen === indexRef.current) {
        togglePlayRef.current();
        return;
      }

      commitQueue(tracks);
      commitIndex(chosen);
      playedRef.current = new Set([chosen]);
      void loadTrack(tracks[chosen], true);
    },
    [commitIndex, commitQueue, loadTrack],
  );

  const playAt = useCallback(
    (queueIndex: number) => {
      const q = queueRef.current;
      if (queueIndex < 0 || queueIndex >= q.length) return;
      commitIndex(queueIndex);
      playedRef.current.add(queueIndex);
      void loadTrack(q[queueIndex], true);
    },
    [commitIndex, loadTrack],
  );

  const addToQueue = useCallback(
    (track: Track) => {
      const q = queueRef.current;
      commitQueue([...q, track]);
      if (q.length === 0) {
        commitIndex(0);
        playedRef.current.add(0);
      }
    },
    [commitIndex, commitQueue],
  );

  const playNext = useCallback(
    (track: Track) => {
      const q = queueRef.current;
      const qIndex = indexRef.current;
      if (qIndex < 0) {
        commitQueue([track]);
        commitIndex(0);
        playedRef.current = new Set([0]);
        return;
      }
      const next = [...q];
      next.splice(qIndex + 1, 0, track);
      commitQueue(next);
      // Keep the shuffle bag consistent with the inserted position.
      if (shuffleRef.current) {
        const shifted = new Set<number>();
        playedRef.current.forEach((position) => shifted.add(position > qIndex ? position + 1 : position));
        playedRef.current = shifted;
      }
    },
    [commitIndex, commitQueue],
  );

  const removeFromQueue = useCallback(
    (queueIndex: number) => {
      const q = queueRef.current;
      if (queueIndex < 0 || queueIndex >= q.length) return;
      const currentIndex = indexRef.current;
      const next = q.filter((_, position) => position !== queueIndex);

      if (!next.length) {
        commitQueue([]);
        commitIndex(-1);
        playedRef.current = new Set();
        stopPlayback();
        return;
      }

      if (queueIndex === currentIndex) {
        const nextIndex = Math.min(queueIndex, next.length - 1);
        commitQueue(next);
        commitIndex(nextIndex);
        playedRef.current = new Set([nextIndex]);
        void loadTrack(next[nextIndex], true);
        return;
      }

      commitQueue(next);
      if (queueIndex < currentIndex) commitIndex(currentIndex - 1);
      if (shuffleRef.current) {
        const shifted = new Set<number>();
        playedRef.current.forEach((position) => {
          if (position === queueIndex) return;
          shifted.add(position > queueIndex ? position - 1 : position);
        });
        playedRef.current = shifted;
      }
    },
    [commitIndex, commitQueue, loadTrack, stopPlayback],
  );

  const moveInQueue = useCallback(
    (from: number, to: number) => {
      const q = queueRef.current;
      if (from < 0 || from >= q.length || to < 0 || to >= q.length || from === to) return;
      const currentTrack = q[indexRef.current];
      const next = [...q];
      const [moved] = next.splice(from, 1);
      if (!moved) return;
      next.splice(to, 0, moved);
      commitQueue(next);

      if (currentTrack) {
        const nextIndex = next.findIndex((track) => track.id === currentTrack.id);
        if (nextIndex >= 0) commitIndex(nextIndex);
      }
      if (shuffleRef.current) playedRef.current = new Set([indexRef.current]);
    },
    [commitIndex, commitQueue],
  );

  const clearQueue = useCallback(() => {
    commitQueue([]);
    commitIndex(-1);
    playedRef.current = new Set();
    stopPlayback();
  }, [commitIndex, commitQueue, stopPlayback]);

  const toggleFavorite = useCallback(
    (track: Track) => {
      const saved = favoritesRef.current;
      const exists = saved.some((item) => item.id === track.id);
      commitFavorites(
        exists ? saved.filter((item) => item.id !== track.id) : [{ ...track }, ...saved],
      );
    },
    [commitFavorites],
  );

  const isFavorite = useCallback(
    (trackId: string) => favorites.some((track) => track.id === trackId),
    [favorites],
  );

  const createPlaylist = useCallback(
    (name: string) => {
      const id = newPlaylistId();
      const playlist: UserPlaylist = {
        id,
        name: name.trim().slice(0, 60) || "My Playlist",
        tracks: [],
        createdAt: Date.now(),
      };
      commitPlaylists([...playlistsRef.current, playlist]);
      return id;
    },
    [commitPlaylists],
  );

  const deletePlaylist = useCallback(
    (id: string) => {
      commitPlaylists(playlistsRef.current.filter((playlist) => playlist.id !== id));
    },
    [commitPlaylists],
  );

  const renamePlaylist = useCallback(
    (id: string, name: string) => {
      const clean = name.trim().slice(0, 60);
      if (!clean) return;
      commitPlaylists(
        playlistsRef.current.map((playlist) =>
          playlist.id === id ? { ...playlist, name: clean } : playlist,
        ),
      );
    },
    [commitPlaylists],
  );

  const addToPlaylist = useCallback(
    (id: string, track: Track) => {
      const existing = playlistsRef.current.find((playlist) => playlist.id === id);
      if (!existing) return false;
      if (existing.tracks.some((item) => item.id === track.id)) return false;
      commitPlaylists(
        playlistsRef.current.map((playlist) =>
          playlist.id === id
            ? { ...playlist, tracks: [...playlist.tracks, { ...track }] }
            : playlist,
        ),
      );
      return true;
    },
    [commitPlaylists],
  );

  const removeFromPlaylist = useCallback(
    (id: string, trackId: string) => {
      commitPlaylists(
        playlistsRef.current.map((playlist) =>
          playlist.id === id
            ? { ...playlist, tracks: playlist.tracks.filter((track) => track.id !== trackId) }
            : playlist,
        ),
      );
    },
    [commitPlaylists],
  );

  // Lock-screen and headset controls where the browser supports Media Session.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    try {
      session.playbackState = isPlaying ? "playing" : "paused";
    } catch {
      // Older browsers can throw here.
    }
    if (!current) return;
    try {
      session.metadata = new MediaMetadata({
        title: current.title,
        artist: current.artist,
        album: current.album || "Comfort Music",
        artwork: current.artwork
          ? [{ src: current.artwork, sizes: "600x600", type: "image/jpeg" }]
          : [],
      });
    } catch {
      // Metadata is a progressive enhancement.
    }
  }, [current, isPlaying]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => togglePlayRef.current()],
      ["pause", () => togglePlayRef.current()],
      ["nexttrack", () => nextRef.current(false)],
      ["previoustrack", () => previousRef.current()],
      [
        "seekto",
        (details) => {
          if (typeof details.seekTime === "number") seekRef.current(details.seekTime);
        },
      ],
    ];
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Unsupported actions are ignored.
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null);
        } catch {
          // Ignore unsupported actions.
        }
      }
    };
  }, []);

  const value = useMemo<PlayerContextValue>(
    () => ({
      queue,
      index,
      current,
      isPlaying,
      isLoading,
      volume,
      muted,
      shuffle,
      repeat,
      expanded,
      error,
      favorites,
      playlists,
      hydrated,
      playQueue,
      togglePlay,
      next: () => goNext(false),
      previous,
      setVolume: (next: number) => {
        const clamped = Math.min(1, Math.max(0, Number.isFinite(next) ? next : 0.85));
        setVolumeState(clamped);
        if (clamped > 0) setMuted(false);
      },
      toggleMute: () => setMuted((was) => !was),
      toggleShuffle: () => {
        setShuffle((was) => {
          const next = !was;
          if (next) {
            const i = indexRef.current;
            playedRef.current = new Set(i >= 0 ? [i] : []);
          }
          return next;
        });
      },
      cycleRepeat: () =>
        setRepeat((mode) => (mode === "off" ? "all" : mode === "all" ? "one" : "off")),
      setExpanded,
      playAt,
      addToQueue,
      playNext,
      removeFromQueue,
      moveInQueue,
      clearQueue,
      toggleFavorite,
      isFavorite,
      createPlaylist,
      deletePlaylist,
      renamePlaylist,
      addToPlaylist,
      removeFromPlaylist,
    }),
    [
      queue,
      index,
      current,
      isPlaying,
      isLoading,
      volume,
      muted,
      shuffle,
      repeat,
      expanded,
      error,
      favorites,
      playlists,
      hydrated,
      playQueue,
      togglePlay,
      goNext,
      previous,
      playAt,
      addToQueue,
      playNext,
      removeFromQueue,
      moveInQueue,
      clearQueue,
      toggleFavorite,
      isFavorite,
      createPlaylist,
      deletePlaylist,
      renamePlaylist,
      addToPlaylist,
      removeFromPlaylist,
    ],
  );

  const progress = useMemo<ProgressContextValue>(
    () => ({ currentTime, duration, seek }),
    [currentTime, duration, seek],
  );

  return (
    <PlayerContext.Provider value={value}>
      <PlayerProgressContext.Provider value={progress}>{children}</PlayerProgressContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const context = useContext(PlayerContext);
  if (!context) throw new Error("usePlayer must be used inside PlayerProvider");
  return context;
}

export function usePlayerProgress(): ProgressContextValue {
  const context = useContext(PlayerProgressContext);
  if (!context) throw new Error("usePlayerProgress must be used inside PlayerProvider");
  return context;
}
