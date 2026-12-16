"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Heart,
  HeartOff,
  ListEnd,
  ListMusic,
  ListPlus,
  MoreHorizontal,
  Play,
  Plus,
} from "lucide-react";
import { usePlayer } from "@/components/PlayerProvider";
import type { Track } from "@/lib/music";

export function TrackMenu({
  track,
  align = "right",
  className = "",
}: {
  track: Track;
  align?: "left" | "right";
  className?: string;
}) {
  const player = usePlayer();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const favorite = player.isFavorite(track.id);

  function close() {
    setOpen(false);
    setNote(null);
  }

  function addNew() {
    const name = window.prompt("Name your playlist", "My Playlist");
    if (name === null) return;
    const clean = name.trim();
    if (!clean) return;
    const id = player.createPlaylist(clean);
    player.addToPlaylist(id, track);
    close();
  }

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((was) => !was)}
        aria-label={`More actions for ${track.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="grid h-9 w-9 place-items-center rounded-full text-silver transition hover:bg-white/[0.07] hover:text-pearl focus-visible:outline focus-visible:outline-2 focus-visible:outline-champagne"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      <AnimatePresence>
        {open ? (
          <>
            <button
              type="button"
              aria-label="Close track menu"
              tabIndex={-1}
              onClick={close}
              className="fixed inset-0 z-40 cursor-default"
            />
            <motion.div
              role="menu"
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className={`absolute top-full z-50 mt-1 w-64 origin-top rounded-2xl border border-white/[0.12] bg-ink-900/95 p-2 shadow-[0_24px_70px_-18px_rgba(0,0,0,0.95)] backdrop-blur-2xl ${
                align === "right" ? "right-0" : "left-0"
              }`}
            >
              {note ? (
                <p className="px-3 py-2 text-[11px] leading-relaxed text-champagne">{note}</p>
              ) : null}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  player.playNext(track);
                  close();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs text-silver transition hover:bg-white/[0.06] hover:text-pearl"
              >
                <Play className="h-3.5 w-3.5" /> Play next
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  player.addToQueue(track);
                  close();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs text-silver transition hover:bg-white/[0.06] hover:text-pearl"
              >
                <ListEnd className="h-3.5 w-3.5" /> Add to queue
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  player.toggleFavorite(track);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs text-silver transition hover:bg-white/[0.06] hover:text-pearl"
              >
                {favorite ? (
                  <>
                    <HeartOff className="h-3.5 w-3.5" /> Remove from favorites
                  </>
                ) : (
                  <>
                    <Heart className="h-3.5 w-3.5" /> Add to favorites
                  </>
                )}
              </button>

              <div className="my-1.5 h-px bg-white/[0.08]" />
              <p className="px-3 pb-1 pt-1 text-[10px] uppercase tracking-[0.16em] text-silver/55">
                Add to playlist
              </p>

              <div className="max-h-44 overflow-y-auto">
                {player.playlists.length === 0 ? (
                  <p className="px-3 py-2 text-[11px] leading-relaxed text-silver/65">
                    No playlists yet. Create one below.
                  </p>
                ) : (
                  player.playlists.map((playlist) => (
                    <button
                      key={playlist.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        const added = player.addToPlaylist(playlist.id, track);
                        if (added) close();
                        else setNote(`Already in “${playlist.name}”.`);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs text-silver transition hover:bg-white/[0.06] hover:text-pearl"
                    >
                      <ListMusic className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{playlist.name}</span>
                      <span className="ml-auto text-[10px] text-silver/50">{playlist.tracks.length}</span>
                    </button>
                  ))
                )}
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={addNew}
                className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs text-champagne transition hover:bg-champagne/10"
              >
                <Plus className="h-3.5 w-3.5" /> New playlist…
              </button>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
