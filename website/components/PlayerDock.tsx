"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { ChevronUp, Loader2, Pause, Play, SkipForward } from "lucide-react";
import { usePlayer, usePlayerProgress } from "@/components/PlayerProvider";
import { PlayerView } from "@/components/PlayerView";

function PlayerSheet() {
  const player = usePlayer();
  const controls = useDragControls();

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") player.setExpanded(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [player]);

  const track = player.current;
  if (!track) return null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Now playing: ${track.title} by ${track.artist}`}
      className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-ink-950"
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%" }}
      transition={{ type: "spring", stiffness: 300, damping: 34, mass: 0.9 }}
      drag="y"
      dragListener={false}
      dragControls={controls}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.55 }}
      onDragEnd={(_, info) => {
        if (info.offset.y > 120 || info.velocity.y > 800) player.setExpanded(false);
      }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0 scale-110 bg-cover bg-center opacity-30 blur-3xl"
          style={{ backgroundImage: `url(${track.artwork || "/img/logo.png"})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink-950/65 via-ink-950/85 to-black" />
      </div>

      <div
        onPointerDown={(event) => controls.start(event)}
        className="relative z-10 flex shrink-0 cursor-grab touch-none justify-center pb-1 pt-3 active:cursor-grabbing"
      >
        <div className="h-1.5 w-12 rounded-full bg-white/25" />
        <span className="sr-only">Drag down to close the player</span>
      </div>

      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <PlayerView variant="sheet" onClose={() => player.setExpanded(false)} />
      </div>
    </motion.div>
  );
}

export function PlayerDock() {
  const player = usePlayer();
  const progress = usePlayerProgress();
  const pathname = usePathname();

  if (
    !player.current ||
    pathname === "/player" ||
    pathname.startsWith("/player/") ||
    pathname.startsWith("/admin")
  ) {
    return null;
  }

  const track = player.current;
  const duration = progress.duration;
  const percent = duration > 0 ? Math.min(100, (progress.currentTime / duration) * 100) : 0;

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4 sm:px-5">
        <div className="pointer-events-auto mx-auto max-w-3xl overflow-hidden rounded-[1.6rem] border border-white/[0.12] bg-ink-900/85 shadow-[0_28px_80px_-22px_rgba(0,0,0,0.95),0_0_50px_-30px_rgba(233,203,163,0.4)] backdrop-blur-2xl">
          <div className="h-[3px] w-full bg-white/[0.06]">
            <div
              className="h-full rounded-r-full bg-gradient-to-r from-champagne/70 to-champagne transition-[width] duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>

          <div className="flex items-center gap-1.5 p-2 sm:gap-2.5 sm:p-2.5">
            <button
              type="button"
              onClick={() => player.setExpanded(true)}
              aria-label="Open full player"
              aria-haspopup="dialog"
              className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-1.5 py-1 text-left transition active:scale-[0.99]"
            >
              <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-ink-800">
                <img
                  src={track.artwork || "/img/logo.png"}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-pearl">{track.title}</span>
                <span className="block truncate text-[11px] text-silver/75">{track.artist}</span>
              </span>
            </button>

            <motion.button
              type="button"
              onClick={player.togglePlay}
              whileTap={{ scale: 0.9 }}
              transition={{ type: "spring", stiffness: 520, damping: 26 }}
              aria-label={player.isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#f6e1c3] to-[#d6ae85] text-[#221708] shadow-[0_10px_28px_-12px_rgba(233,203,163,0.9)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne"
            >
              {player.isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : player.isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              )}
            </motion.button>

            <button
              type="button"
              onClick={player.next}
              aria-label="Next song"
              className="hidden h-11 w-11 shrink-0 place-items-center rounded-full text-silver transition hover:bg-white/[0.06] hover:text-pearl active:scale-90 sm:grid"
            >
              <SkipForward className="h-[18px] w-[18px] fill-current" />
            </button>

            <button
              type="button"
              onClick={() => player.setExpanded(true)}
              aria-label="Expand player"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-silver transition hover:text-pearl active:scale-90"
            >
              <ChevronUp className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>{player.expanded ? <PlayerSheet key="player-sheet" /> : null}</AnimatePresence>
    </>
  );
}
