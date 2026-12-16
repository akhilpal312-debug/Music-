"use client";

import { ArrowDown, ArrowUp, ListMusic, Pause, Play, Trash2, X } from "lucide-react";
import { usePlayer } from "@/components/PlayerProvider";
import { formatTime } from "@/lib/music";

export function QueuePanel() {
  const player = usePlayer();

  if (player.queue.length === 0) {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-6 py-10 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-champagne">
          <ListMusic className="h-5 w-5" />
        </span>
        <p className="text-sm text-pearl">Your queue is empty.</p>
        <p className="max-w-[240px] text-xs leading-relaxed text-silver/75">
          Play a song from Discover or Search and it will join the queue here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-1">
        <p className="text-[11px] text-silver/70">
          {player.queue.length} {player.queue.length === 1 ? "song" : "songs"}
          {typeof player.index === "number" && player.index >= 0 ? ` · playing ${player.index + 1}` : ""}
        </p>
        <button
          type="button"
          onClick={player.clearQueue}
          className="rounded-full px-3 py-1.5 text-[11px] text-silver transition hover:bg-white/[0.06] hover:text-pearl"
        >
          Clear queue
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
        {player.queue.map((track, position) => {
          const isCurrent = position === player.index;
          return (
            <div
              key={`${track.id}-${position}`}
              className={`flex items-center gap-2 rounded-xl border px-2 py-2 transition ${
                isCurrent
                  ? "border-champagne/25 bg-champagne/[0.08]"
                  : "border-transparent hover:bg-white/[0.04]"
              }`}
            >
              <button
                type="button"
                onClick={() => player.playAt(position)}
                aria-label={
                  isCurrent && player.isPlaying
                    ? `Pause ${track.title}`
                    : `Play ${track.title} by ${track.artist}`
                }
                className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/10"
              >
                <img
                  src={track.artwork || "/img/logo.png"}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-0 grid place-items-center bg-black/35 opacity-0 transition hover:opacity-100 focus-visible:opacity-100">
                  {isCurrent && player.isPlaying ? (
                    <Pause className="h-3.5 w-3.5 fill-pearl text-pearl" />
                  ) : (
                    <Play className="ml-0.5 h-3.5 w-3.5 fill-pearl text-pearl" />
                  )}
                </span>
              </button>

              <div className="min-w-0 flex-1">
                <p className={`truncate text-xs font-medium ${isCurrent ? "text-champagne" : "text-pearl"}`}>
                  {track.title}
                </p>
                <p className="truncate text-[11px] text-silver/70">{track.artist}</p>
              </div>

              {track.durationMs > 0 ? (
                <span className="hidden text-[10px] tabular-nums text-silver/45 sm:block">
                  {formatTime(track.durationMs / 1000)}
                </span>
              ) : null}

              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  onClick={() => player.moveInQueue(position, position - 1)}
                  disabled={position === 0}
                  aria-label={`Move ${track.title} up`}
                  className="grid h-8 w-7 place-items-center rounded-lg text-silver/55 transition hover:bg-white/[0.06] hover:text-pearl disabled:opacity-25"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => player.moveInQueue(position, position + 1)}
                  disabled={position === player.queue.length - 1}
                  aria-label={`Move ${track.title} down`}
                  className="grid h-8 w-7 place-items-center rounded-lg text-silver/55 transition hover:bg-white/[0.06] hover:text-pearl disabled:opacity-25"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => player.removeFromQueue(position)}
                  aria-label={`Remove ${track.title} from queue`}
                  className="grid h-8 w-7 place-items-center rounded-lg text-silver/55 transition hover:bg-white/[0.06] hover:text-pearl"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {player.queue.length > 1 ? (
        <p className="flex items-center gap-1.5 px-3 pt-3 text-[10px] leading-relaxed text-silver/50">
          <Trash2 className="h-3 w-3" /> Remove a song or reorder it here. Changes apply to this queue only.
        </p>
      ) : null}
    </div>
  );
}
