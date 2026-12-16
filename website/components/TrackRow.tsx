"use client";

import { Heart, Pause, Play, X } from "lucide-react";
import { usePlayer } from "@/components/PlayerProvider";
import { TrackMenu } from "@/components/TrackMenu";
import { formatTime, type Track } from "@/lib/music";

export function TrackRow({
  track,
  tracks,
  index,
  rank,
  dense = false,
  onRemove,
  removeLabel = "Remove",
  showAlbum = true,
}: {
  track: Track;
  tracks: Track[];
  index: number;
  rank?: number;
  dense?: boolean;
  onRemove?: () => void;
  removeLabel?: string;
  showAlbum?: boolean;
}) {
  const player = usePlayer();
  const isCurrent = player.current?.id === track.id;
  const playingThis = isCurrent && player.isPlaying;
  const favorite = player.isFavorite(track.id);

  return (
    <div
      className={`group flex items-center gap-3 rounded-2xl border px-2.5 transition duration-300 sm:px-3 ${
        dense ? "py-1.5" : "py-2.5"
      } ${
        isCurrent
          ? "border-champagne/25 bg-gradient-to-r from-champagne/[0.10] via-white/[0.04] to-transparent"
          : "border-transparent hover:border-white/[0.08] hover:bg-white/[0.035]"
      }`}
    >
      {typeof rank === "number" ? (
        <span
          className={`hidden w-6 shrink-0 text-center font-display text-base tabular-nums sm:block ${
            isCurrent ? "text-champagne" : "text-silver/55"
          }`}
        >
          {rank}
        </span>
      ) : null}

      <button
        type="button"
        onClick={() => player.playQueue(tracks, index)}
        aria-label={playingThis ? `Pause ${track.title}` : `Play ${track.title} by ${track.artist}`}
        className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-ink-800 shadow-[0_8px_20px_-10px_rgba(0,0,0,0.9)] transition active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-champagne"
      >
        <img
          src={track.artwork || "/img/logo.png"}
          alt=""
          loading="lazy"
          className={`h-full w-full object-cover transition duration-300 group-hover:opacity-35 ${
            playingThis ? "opacity-35" : ""
          }`}
        />
        <span className="absolute inset-0 grid place-items-center">
          {playingThis ? (
            <Pause className="h-4 w-4 fill-pearl text-pearl drop-shadow" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-pearl text-pearl opacity-0 drop-shadow transition group-hover:opacity-100" />
          )}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p
            className={`truncate text-sm font-medium ${isCurrent ? "text-champagne" : "text-pearl"}`}
          >
            {track.title}
          </p>
          {playingThis ? (
            <span className="flex h-3 shrink-0 items-end gap-[2px]" aria-hidden>
              <span className="eq-bar" />
              <span className="eq-bar [animation-delay:-0.35s]" />
              <span className="eq-bar [animation-delay:-0.7s]" />
            </span>
          ) : null}
        </div>
        <p className="truncate text-xs text-silver/80">
          {track.artist}
          {showAlbum && track.album ? (
            <span className="hidden sm:inline">
              <span className="mx-1.5 text-silver/35">·</span>
              {track.album}
            </span>
          ) : null}
        </p>
      </div>

      {track.durationMs > 0 ? (
        <span className="hidden w-10 shrink-0 text-right text-[11px] tabular-nums text-silver/55 md:block">
          {formatTime(track.durationMs / 1000)}
        </span>
      ) : null}

      <button
        type="button"
        onClick={() => player.toggleFavorite(track)}
        aria-label={favorite ? `Remove ${track.title} from favorites` : `Add ${track.title} to favorites`}
        aria-pressed={favorite}
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-champagne ${
          favorite ? "text-rose" : "text-silver/50 hover:text-pearl"
        }`}
      >
        <Heart className={`h-4 w-4 ${favorite ? "fill-current" : ""}`} />
      </button>

      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`${removeLabel} ${track.title}`}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-silver/50 transition hover:bg-white/[0.05] hover:text-pearl active:scale-90"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}

      <TrackMenu track={track} />
    </div>
  );
}

export function TrackList({
  tracks,
  showRank = false,
  onRemove,
  removeLabel,
  showAlbum = true,
}: {
  tracks: Track[];
  showRank?: boolean;
  onRemove?: (track: Track, index: number) => void;
  removeLabel?: string;
  showAlbum?: boolean;
}) {
  return (
    <div className="space-y-1">
      {tracks.map((track, index) => (
        <TrackRow
          key={`${track.id}-${index}`}
          track={track}
          tracks={tracks}
          index={index}
          rank={showRank ? index + 1 : undefined}
          onRemove={onRemove ? () => onRemove(track, index) : undefined}
          removeLabel={removeLabel}
          showAlbum={showAlbum}
        />
      ))}
    </div>
  );
}
