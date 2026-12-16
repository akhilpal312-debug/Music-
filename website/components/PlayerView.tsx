"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Heart,
  ListMusic,
  Loader2,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayer, usePlayerProgress } from "@/components/PlayerProvider";
import { LyricsPanel } from "@/components/LyricsPanel";
import { QueuePanel } from "@/components/QueuePanel";
import { TrackMenu } from "@/components/TrackMenu";
import { formatTime } from "@/lib/music";

type PanelTab = "queue" | "lyrics";

function rangeStyle(percent: number): CSSProperties {
  return { "--fill": `${Math.min(100, Math.max(0, percent))}%` } as CSSProperties;
}

function RoundButton({
  label,
  onClick,
  active = false,
  large = false,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  large?: boolean;
  children: ReactNode;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      whileTap={{ scale: 0.88 }}
      transition={{ type: "spring", stiffness: 520, damping: 26 }}
      className={`grid shrink-0 place-items-center rounded-full border backdrop-blur-xl transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-champagne ${
        large ? "h-12 w-12" : "h-10 w-10"
      } ${
        active
          ? "border-champagne/35 bg-champagne/15 text-champagne shadow-[0_0_24px_-8px_rgba(233,203,163,0.5)]"
          : "border-white/[0.08] bg-white/[0.045] text-silver hover:border-white/20 hover:bg-white/[0.08] hover:text-pearl"
      }`}
    >
      {children}
    </motion.button>
  );
}

function PanelTabs({
  tab,
  onChange,
  queueCount,
}: {
  tab: PanelTab;
  onChange: (tab: PanelTab) => void;
  queueCount: number;
}) {
  return (
    <div className="flex items-center gap-1 border-b border-white/[0.07] p-1.5">
      <button
        type="button"
        onClick={() => onChange("queue")}
        aria-pressed={tab === "queue"}
        className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs transition ${
          tab === "queue"
            ? "bg-white/[0.09] text-pearl"
            : "text-silver/70 hover:bg-white/[0.04] hover:text-pearl"
        }`}
      >
        <ListMusic className="h-3.5 w-3.5" /> Queue
        <span className="rounded-full bg-white/[0.07] px-1.5 py-0.5 text-[10px] tabular-nums text-silver/75">
          {queueCount}
        </span>
      </button>
      <button
        type="button"
        onClick={() => onChange("lyrics")}
        aria-pressed={tab === "lyrics"}
        className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs transition ${
          tab === "lyrics"
            ? "bg-white/[0.09] text-pearl"
            : "text-silver/70 hover:bg-white/[0.04] hover:text-pearl"
        }`}
      >
        <Mic2 className="h-3.5 w-3.5" /> Lyrics
      </button>
    </div>
  );
}

export function PlayerView({
  onClose,
  variant = "page",
}: {
  onClose?: () => void;
  variant?: "sheet" | "page";
}) {
  const player = usePlayer();
  const progress = usePlayerProgress();
  const [tab, setTab] = useState<PanelTab>("queue");
  const [panelOpen, setPanelOpen] = useState(false);

  const track = player.current;

  if (!track) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-[1.5rem] border border-white/10 bg-white/[0.04] text-champagne">
          <ListMusic className="h-7 w-7" />
        </span>
        <h1 className="font-display text-3xl tracking-tight text-pearl">Nothing is playing yet.</h1>
        <p className="max-w-sm text-sm leading-relaxed text-silver">
          Choose a song from Discover or Search. The player then stays with you across every page.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Link href="/discover" className="btn-primary px-5 py-2.5 text-xs">
            Open Discover
          </Link>
          <Link href="/search" className="btn-ghost px-5 py-2.5 text-xs">
            Search music
          </Link>
        </div>
      </div>
    );
  }

  const favorite = player.isFavorite(track.id);
  const duration = progress.duration > 0 ? progress.duration : 0;
  const shown = Math.min(progress.currentTime, duration || progress.currentTime);
  const progressPercent = duration > 0 ? (shown / duration) * 100 : 0;
  const shownVolume = player.muted ? 0 : player.volume;

  function chooseTab(next: PanelTab) {
    const desktop =
      typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;
    if (desktop) {
      setTab(next);
      return;
    }
    if (panelOpen && tab === next) {
      setPanelOpen(false);
    } else {
      setTab(next);
      setPanelOpen(true);
    }
  }

  return (
    <div
      className={`relative mx-auto flex h-full w-full max-w-6xl flex-col px-4 pb-8 sm:px-6 ${
        variant === "page" ? "pt-4 sm:pt-6" : "pt-1"
      }`}
    >
      <div className="flex items-center justify-between gap-3 py-2">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-champagne/80">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-champagne/70" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-champagne" />
          </span>
          Now Playing
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close full player"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/[0.1] bg-white/[0.05] text-silver backdrop-blur-xl transition hover:text-pearl active:scale-90"
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        ) : (
          <Link
            href="/discover"
            className="rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-[11px] text-silver transition hover:text-pearl"
          >
            Add more music
          </Link>
        )}
      </div>

      <AnimatePresence initial={false}>
        {player.error ? (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="status"
            className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/[0.07] px-4 py-2.5 text-xs leading-relaxed text-amber-100/90"
          >
            <span>{player.error}</span>
            <button
              type="button"
              onClick={player.togglePlay}
              className="shrink-0 rounded-full border border-amber-200/25 px-3 py-1 text-[11px] text-amber-50 transition hover:bg-amber-200/10"
            >
              Try again
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="grid flex-1 items-start gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-10">
        <div className="mx-auto w-full max-w-[440px] lg:max-w-none">
          <motion.div
            animate={player.isPlaying ? { scale: [1, 1.012, 1] } : { scale: 1 }}
            transition={
              player.isPlaying
                ? { duration: 7, repeat: Infinity, ease: "easeInOut" }
                : { duration: 0.4 }
            }
            className="relative mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-[2.2rem] border border-white/[0.14] bg-ink-800 shadow-[0_40px_90px_-35px_rgba(0,0,0,0.95),0_0_80px_-40px_rgba(233,203,163,0.5)]"
          >
            <img
              src={track.artwork || "/img/logo.png"}
              alt={`Artwork for ${track.title} by ${track.artist}`}
              className="h-full w-full object-cover"
              draggable={false}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.03] to-white/[0.12]" />
            <span className="absolute bottom-3 left-3 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-pearl/90 backdrop-blur-xl">
              Official preview
            </span>
          </motion.div>

          <div className="mt-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="line-clamp-2 font-display text-[1.9rem] leading-[1.08] tracking-tight text-pearl sm:text-4xl">
                {track.title}
              </h1>
              <p className="mt-1.5 truncate text-sm text-silver">{track.artist}</p>
              {track.album ? (
                <p className="truncate text-xs text-silver/55">{track.album}</p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => player.toggleFavorite(track)}
                aria-label={
                  favorite ? `Remove ${track.title} from favorites` : `Add ${track.title} to favorites`
                }
                aria-pressed={favorite}
                className={`grid h-10 w-10 place-items-center rounded-full transition active:scale-90 ${
                  favorite ? "text-rose" : "text-silver hover:text-pearl"
                }`}
              >
                <Heart className={`h-[18px] w-[18px] ${favorite ? "fill-current" : ""}`} />
              </button>
              <TrackMenu track={track} />
            </div>
          </div>

          <div className="mt-5">
            <input
              type="range"
              min={0}
              max={Math.max(duration, 0.1)}
              step={0.1}
              value={Math.min(shown, Math.max(duration, 0.1))}
              onChange={(event) => progress.seek(Number(event.target.value))}
              aria-label="Playback position"
              aria-valuetext={`${formatTime(shown)} of ${formatTime(duration)}`}
              className="range-glass w-full"
              style={rangeStyle(progressPercent)}
            />
            <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums text-silver/65">
              <span>{formatTime(shown)}</span>
              <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-silver/45">
                {player.isLoading ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" /> Loading
                  </>
                ) : (
                  "Preview clip"
                )}
              </span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <RoundButton
              label={player.shuffle ? "Turn shuffle off" : "Turn shuffle on"}
              onClick={player.toggleShuffle}
              active={player.shuffle}
            >
              <Shuffle className="h-4 w-4" />
            </RoundButton>

            <RoundButton label="Previous song" onClick={player.previous} large>
              <SkipBack className="h-[18px] w-[18px] fill-current" />
            </RoundButton>

            <motion.button
              type="button"
              onClick={player.togglePlay}
              aria-label={player.isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
              whileTap={{ scale: 0.92 }}
              whileHover={{ scale: 1.03 }}
              transition={{ type: "spring", stiffness: 480, damping: 24 }}
              className="grid h-[4.25rem] w-[4.25rem] shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#f6e1c3] to-[#d6ae85] text-[#221708] shadow-[0_18px_50px_-16px_rgba(233,203,163,0.85),inset_0_1px_0_rgba(255,255,255,0.55)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne"
            >
              {player.isLoading ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : player.isPlaying ? (
                <Pause className="h-6 w-6 fill-current" />
              ) : (
                <Play className="ml-1 h-6 w-6 fill-current" />
              )}
            </motion.button>

            <RoundButton label="Next song" onClick={player.next} large>
              <SkipForward className="h-[18px] w-[18px] fill-current" />
            </RoundButton>

            <RoundButton
              label={
                player.repeat === "off"
                  ? "Turn repeat on"
                  : player.repeat === "all"
                    ? "Repeat all songs"
                    : "Repeat this song"
              }
              onClick={player.cycleRepeat}
              active={player.repeat !== "off"}
            >
              {player.repeat === "one" ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
            </RoundButton>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={player.toggleMute}
              aria-label={player.muted ? "Unmute" : "Mute"}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-silver transition hover:text-pearl active:scale-90"
            >
              {player.muted || player.volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={shownVolume}
              onChange={(event) => player.setVolume(Number(event.target.value))}
              aria-label="Volume"
              className="range-glass w-24 sm:w-32"
              style={rangeStyle(shownVolume * 100)}
            />

            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => chooseTab("lyrics")}
                aria-pressed={panelOpen && tab === "lyrics"}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] transition lg:hidden ${
                  panelOpen && tab === "lyrics"
                    ? "border-champagne/30 bg-champagne/10 text-champagne"
                    : "border-white/[0.08] bg-white/[0.04] text-silver hover:text-pearl"
                }`}
              >
                <Mic2 className="h-3.5 w-3.5" /> Lyrics
              </button>
              <button
                type="button"
                onClick={() => chooseTab("queue")}
                aria-pressed={panelOpen && tab === "queue"}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] transition lg:hidden ${
                  panelOpen && tab === "queue"
                    ? "border-champagne/30 bg-champagne/10 text-champagne"
                    : "border-white/[0.08] bg-white/[0.04] text-silver hover:text-pearl"
                }`}
              >
                <ListMusic className="h-3.5 w-3.5" /> Queue {player.queue.length}
              </button>
              <Link
                href="/player"
                onClick={onClose}
                className="hidden rounded-full border border-white/[0.08] bg-white/[0.04] px-3.5 py-2 text-[11px] text-silver transition hover:text-pearl sm:inline-flex lg:hidden"
              >
                Open page
              </Link>
            </div>
          </div>

          <p className="mt-4 text-[11px] leading-relaxed text-silver/50">
            Official ~30 second preview clip from the Apple Music catalogue.{" "}
            {track.trackViewUrl ? (
              <a
                href={track.trackViewUrl}
                target="_blank"
                rel="noreferrer"
                className="text-champagne/80 underline-offset-4 hover:underline"
              >
                Open the full song in Apple Music
              </a>
            ) : null}
            {" "}Full streaming, offline downloads and equaliser effects live in the{" "}
            <Link href="/download" className="text-champagne/80 underline-offset-4 hover:underline">
              Comfort Android app
            </Link>
            .
          </p>

          <AnimatePresence initial={false}>
            {panelOpen ? (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 340, damping: 34 }}
                className="mt-4 overflow-hidden lg:hidden"
              >
                <div className="flex h-[380px] flex-col rounded-[1.6rem] border border-white/[0.1] bg-white/[0.045] backdrop-blur-2xl">
                  <PanelTabs tab={tab} onChange={setTab} queueCount={player.queue.length} />
                  <div className="flex min-h-0 flex-1 flex-col pt-2">
                    {tab === "queue" ? <QueuePanel /> : <LyricsPanel />}
                  </div>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <aside className="hidden h-[540px] min-h-0 flex-col overflow-hidden rounded-[1.9rem] border border-white/[0.1] bg-white/[0.045] shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] backdrop-blur-2xl lg:flex">
          <PanelTabs tab={tab} onChange={setTab} queueCount={player.queue.length} />
          <div className="flex min-h-0 flex-1 flex-col pt-2">
            {tab === "queue" ? <QueuePanel /> : <LyricsPanel />}
          </div>
        </aside>
      </div>
    </div>
  );
}
